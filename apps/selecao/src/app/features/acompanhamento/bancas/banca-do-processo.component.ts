import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  effect,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AceitesPendentes, PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type {
  ComposicaoDaBancaDto,
  DesignacaoDaComposicaoDto,
  SubstituicaoNaBancaDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  ConfirmDialogComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { instanteLegivel } from '@uniplus/shared-utils';
import { AcoesDaComposicao } from './acoes-da-composicao';
import type { BancaDoProcesso } from './bancas-do-processo';
import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';
import { focoPerdido } from './foco-perdido';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';
import { IntegrantesDaBancaComponent } from './integrantes-da-banca.component';
import { LeituraDaComposicao } from './leitura-da-composicao';
import { substituicoesQueSeguemNoLugarDoVice } from './lugar-do-vice';
import type { DadosDaSubstituicao } from './pedidos-da-composicao';
import { TEXTOS_DAS_RECUSAS_DA_COMPOSICAO } from './recusas-da-composicao';
import { RevogarDesignacaoDialogComponent } from './revogar-designacao-dialog.component';
import { RegistrarSubstituicaoDialogComponent } from './registrar-substituicao-dialog.component';
import {
  PESSOA_SEM_NOME,
  nomeDaDesignacao,
  quantosEmMontagem,
  substituicaoEmCurso,
} from './situacao-da-composicao';

/** O que quem encerra antes precisa saber sobre o lugar do vice, que não se encerra junto. */
function avisosDoLugarDoVice(
  composicao: ComposicaoDaBancaDto,
  alvo: SubstituicaoNaBancaDto,
): readonly string[] {
  const seguem = substituicoesQueSeguemNoLugarDoVice(composicao, alvo);
  if (seguem.length === 0) return [];
  const frases = seguem.map((item) => fraseDoLugarDoVice(composicao, item));
  const quais = seguem.length === 1 ? 'essa substituição' : 'essas substituições';
  const finalidade = seguem.some((item) => substituicaoEmCurso(composicao, item))
    ? 'Para que volte a atuar'
    : 'Para que não seja substituído';
  return [...frases, `${finalidade}, encerre também ${quais}.`];
}

/** Só quem está substituído agora deixou de atuar; a que ainda vai começar apenas está registrada. */
function fraseDoLugarDoVice(
  composicao: ComposicaoDaBancaDto,
  item: SubstituicaoNaBancaDto,
): string {
  const nome = (id: string) => nomeDaDesignacao(composicao, id, PESSOA_SEM_NOME);
  const vice = nome(item.designacaoSubstituidaId);
  const suplente = nome(item.designacaoSubstitutaId);
  const fim = instanteLegivel(item.encerradaEm);
  return substituicaoEmCurso(composicao, item)
    ? `${vice} continua substituído por ${suplente} até ${fim} e não atua.`
    : `A substituição de ${vice} por ${suplente}, até ${fim}, continua registrada.`;
}

function efeitoDoEncerramento(
  composicao: ComposicaoDaBancaDto,
  alvo: SubstituicaoNaBancaDto,
  substituida: string,
): string {
  // A que ainda não começou é cancelada: ninguém saiu da banca para voltar a ela.
  return substituicaoEmCurso(composicao, alvo)
    ? `${substituida} volta a atuar na banca na hora.`
    : 'Ela ainda não começou e deixa de valer.';
}

function mensagemDoEncerramento(
  composicao: ComposicaoDaBancaDto,
  alvo: SubstituicaoNaBancaDto,
): string {
  const nome = (id: string) => nomeDaDesignacao(composicao, id, PESSOA_SEM_NOME);
  const substituida = nome(alvo.designacaoSubstituidaId);
  return [
    `Encerrar agora a substituição de ${substituida} por ${nome(alvo.designacaoSubstitutaId)}?`,
    efeitoDoEncerramento(composicao, alvo, substituida),
    ...avisosDoLugarDoVice(composicao, alvo),
  ].join(' ');
}

/**
 * Uma banca do processo: o nome, o recorte e, ao abrir, a composição. A composição só é pedida
 * à API na primeira abertura, para que o processo com várias bancas não faça todas as consultas
 * de uma vez.
 */
@Component({
  selector: 'sel-banca-do-processo',
  standalone: true,
  imports: [
    AlertComponent,
    ConfirmarComposicaoDialogComponent,
    ConfirmDialogComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IncluirIntegranteDialogComponent,
    IntegrantesDaBancaComponent,
    RegistrarSubstituicaoDialogComponent,
    RevogarDesignacaoDialogComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [LeituraDaComposicao, AcoesDaComposicao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './banca-do-processo.component.html',
  styleUrl: './banca-do-processo.component.css',
})
export class BancaDoProcessoComponent {
  readonly banca = input.required<BancaDoProcesso>();
  /** A análise que a banca faz. */
  readonly analiseId = input.required<string>();
  /** Identificador único na página, para ligar o botão ao conteúdo que ele abre. */
  readonly idBase = input.required<string>();
  /** Destino da agenda das sessões; nulo quando a pessoa não a abre. */
  readonly destinoDasSessoes = input<readonly string[] | null>(null);
  readonly destinoDosRecursos = input<readonly string[] | null>(null);
  /** A banca se mostra sem as ações da composição. */
  readonly somenteConsulta = input(false);

  protected readonly textoNaoEncontrada = TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['nao_encontrada'];
  protected readonly composicao = inject(LeituraDaComposicao);
  protected readonly acoes = inject(AcoesDaComposicao);
  protected readonly aberta = signal(false);
  protected readonly incluindo = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly substituindo = signal(false);
  protected readonly dadosDaSubstituicao = signal<Partial<DadosDaSubstituicao>>({});
  protected readonly encerrando = signal<SubstituicaoNaBancaDto | null>(null);
  protected readonly revogando = signal<DesignacaoDaComposicaoDto | null>(null);
  private readonly permissoes = inject(PermissoesService);
  protected readonly podeDesignar = computed(
    () => !this.somenteConsulta() && this.permissoes.temAlguma(PERMISSAO.selecao.bancasDesignar),
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly recusada = computed(() => {
    const { estado } = this.composicao.situacao();
    return estado === 'nao-encontrada' || estado === 'acesso-negado';
  });
  private readonly algumaJanelaAberta = computed(
    () =>
      this.incluindo() ||
      this.confirmando() ||
      this.substituindo() ||
      this.revogando() !== null ||
      this.encerrando() !== null,
  );

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.composicao.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: computed(() => this.composicao.situacao().estado === 'lendo'),
    recarregar: () => this.lerDeNovo(),
    destino: () => this.host.nativeElement.querySelector('button'),
    recusada: this.recusada,
  });

  private readonly aceites = inject(AceitesPendentes);

  constructor() {
    effect(() => {
      if (this.aceites.aceitesRegistrados() > 0) untracked(() => this.relerARecusada());
    });
    // A releitura recusada tira os botões; fechada a janela, o foco não teria para onde voltar.
    effect(() => {
      if (!this.recusada() || this.algumaJanelaAberta()) return;
      afterNextRender(() => this.devolverOFocoAoTitulo(), { injector: this.injector });
    });
  }

  protected alternar(): void {
    const abrir = !this.aberta();
    this.aberta.set(abrir);
    if (abrir && this.composicao.situacao().estado === 'fechada') {
      void this.composicao.ler(this.banca().local);
    }
  }

  protected lerDeNovo(): void {
    void this.reler();
  }

  /** A leitura recusada pelo termo pendente volta a ser feita quando a pessoa o aceita. */
  private relerARecusada(): void {
    if (this.composicao.situacao().estado === 'acesso-negado') this.lerDeNovo();
  }

  /**
   * Depois de uma ação que tira da tela o botão em que a pessoa estava (retirar, revogar), o foco
   * volta ao título da banca, para não ficar solto no início da página.
   */
  private async reler(): Promise<void> {
    await this.composicao.ler(this.banca().local);
    setTimeout(() => this.devolverOFocoAoTitulo());
  }

  private devolverOFocoAoTitulo(): void {
    if (!focoPerdido()) return;
    this.host.nativeElement.querySelector('button')?.focus();
  }

  protected readonly emMontagem = quantosEmMontagem;
  protected readonly mensagemDoEncerramento = mensagemDoEncerramento;

  protected abrirSubstituicao(dados: Partial<DadosDaSubstituicao>): void {
    this.dadosDaSubstituicao.set(dados);
    this.substituindo.set(true);
  }

  protected async encerrarAntes(): Promise<void> {
    const alvo = this.encerrando();
    if (alvo === null) return;
    const resultado = await this.acoes.anteciparFim(this.banca().local, alvo.id);
    if (!resultado.descartado) this.lerDeNovo();
  }

  protected async retirar(designacaoId: string): Promise<void> {
    const resultado = await this.acoes.retirar(this.banca().local, designacaoId);
    if (!resultado.descartado) this.lerDeNovo();
  }
}
