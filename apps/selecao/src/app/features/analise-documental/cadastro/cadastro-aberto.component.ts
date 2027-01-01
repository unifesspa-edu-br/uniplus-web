import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import {
  SituacaoDoCadastroCodigo,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  FalhaDeLeituraComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { OrigemDosArquivos } from '../../comum-das-bancas/origem-dos-arquivos';
import { OrigemDosArquivosDoCadastro } from './origem-dos-arquivos-do-cadastro';
import { AberturaDoArquivo } from '../../comum-das-bancas/abertura-do-arquivo';
import { CpfPelaBancaComponent } from './cpf-pela-banca.component';
import { CadastroRetiradoComponent, type RetiradaDoCadastro } from './cadastro-retirado.component';
import { DadosCalculadosComponent } from './dados-calculados.component';
import { DadosDeclaradosComponent } from './dados-declarados.component';
import { DocumentosDoCadastroComponent } from './documentos-do-cadastro.component';
import { DocumentosDoCadastroPipe } from './documentos-do-cadastro.pipe';
import { DocumentosNaoPedidosComponent } from './documentos-nao-pedidos.component';
import { IdentificacaoDaPessoaCandidataComponent } from './identificacao-da-pessoa-candidata.component';
import { LeituraDoCadastro, type AcaoConcluida, type CadastroAAbrir } from './leitura-do-cadastro';
import { textoDaReserva } from '../linha-do-cadastro';
import { PareceresPreliminaresComponent } from './pareceres-preliminares.component';
import { AtualizacaoComponent } from '../../comum-das-bancas/atualizacao.component';

const ACESSO_CONFIRMADO = 'Seu acesso a este cadastro foi confirmado.';
const ACESSO_SEGUE_SEM_CONFIRMACAO = 'Ainda não foi possível confirmar o seu acesso.';

/**
 * A leitura de um cadastro da banca. O que se faz com ele entra por projeção: `avisosDoCadastro` no
 * topo, a área de ação depois dos documentos e `aposARetirada` quando o cadastro sai da tela. O
 * conteúdo projetado enxerga `LeituraDoCadastro`.
 *
 * Quando o cadastro sai da tela, `retirado` avisa quem o usa para descartar o que guarda dele.
 */
@Component({
  selector: 'sel-cadastro-aberto',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    RegiaoDeAvisoComponent,
    SpinnerComponent,
    ValorEmConsultaComponent,
    CadastroRetiradoComponent,
    CpfPelaBancaComponent,
    DadosCalculadosComponent,
    DadosDeclaradosComponent,
    DocumentosDoCadastroComponent,
    DocumentosDoCadastroPipe,
    DocumentosNaoPedidosComponent,
    IdentificacaoDaPessoaCandidataComponent,
    PareceresPreliminaresComponent,
    AtualizacaoComponent,
  ],
  providers: [
    AberturaDoArquivo,
    LeituraDoCadastro,
    { provide: OrigemDosArquivos, useClass: OrigemDosArquivosDoCadastro },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cadastro-aberto.component.html',
})
export class CadastroAbertoComponent {
  protected readonly situacaoDisponivel = SituacaoDoCadastroCodigo.DISPONIVEL;
  protected readonly textoDaReserva = textoDaReserva;
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly avaliacaoId = input.required<string>();
  /** A área de ação mostra os documentos ela mesma. */
  readonly documentosNaAcao = input(false);
  readonly retirado = output<void>();
  /** A área de ação mostra os dados declarados ela mesma. */
  readonly dadosNaAcao = input(false);
  readonly permiteAtualizar = input(false);
  protected readonly atualizar = () => this.leitura.atualizar();
  protected readonly textosDaAtualizacao = {
    mudou: 'Cadastro atualizado. Há mudanças.',
    igual: 'Cadastro atualizado. Não há mudanças.',
    falhou:
      'Não foi possível atualizar o cadastro agora. Tente de novo pelo botão Atualizar cadastro.',
  };

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly abertura = inject(AberturaDoArquivo);
  protected readonly leitura = inject(LeituraDoCadastro);
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');
  private readonly areaSemConfirmacao = viewChild<ElementRef<HTMLElement>>('semConfirmacao');

  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  private confirmando = false;
  protected readonly cadastroEmTela = computed(() => ({
    local: this.local(),
    avaliacaoId: this.avaliacaoId(),
  }));
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'cadastro',
    falha: this.leitura.falha,
    pendente: this.leitura.carregando,
    recarregar: () => this.leitura.tentarDeNovo(),
    registro: computed(() => {
      const local = this.local();
      return `${local.processoId}|${local.faseId}|${local.etapaId}|${local.bancaId}|${this.avaliacaoId()}`;
    }),
    destino: () => this.mensagemDaRetirada() ?? this.tituloDoParecerAssumido() ?? this.titulo(),
    recusada: computed(() => this.leitura.retirada() !== null),
  });

  constructor() {
    effect(() => {
      const pedido = this.cadastroEmTela();
      untracked(() => this.abrir(pedido));
    });
    this.reagirALeitura();
    this.focarOAvisoSeAReleituraFalhar();
  }

  /** Sem a releitura não há parecer que receba o foco: ele fica no aviso do que foi concluído. */
  private focarOAvisoSeAReleituraFalhar(): void {
    effect(() => {
      if (!this.leitura.falha()) return;
      const acao = untracked(this.leitura.acaoConcluida);
      if (acao?.foco === 'parecer') untracked(() => this.focarOAvisoSeOFocoSePerdeu());
    });
  }

  /** Quem já foi para outro controle enquanto o cadastro era relido continua onde está. */
  private focarOAvisoSeOFocoSePerdeu(): void {
    const focar = () => {
      if (document.activeElement === document.body) this.areaDoResultado()?.nativeElement.focus();
    };
    afterNextRender(focar, { injector: this.injector });
  }

  private reagirALeitura(): void {
    effect(() => {
      const acao = this.leitura.acaoConcluida();
      // O leitor de tela não fica com um aviso que já saiu da tela.
      untracked(() => (acao ? this.anunciar(acao) : this.anunciador.dizer('')));
    });
    effect(() => {
      const retirada = this.leitura.retirada();
      if (retirada) untracked(() => this.encerrar(retirada));
    });
    effect(() => {
      if (this.leitura.acessoNaoConfirmado()) untracked(() => this.focar(this.areaSemConfirmacao));
    });
  }

  protected async confirmarAcesso(): Promise<void> {
    if (this.confirmando) return;
    this.confirmando = true;
    const confirmado = await this.leitura.conferirAcesso();
    this.confirmando = false;
    if (this.leitura.acessoNaoConfirmado()) this.anunciador.dizer(ACESSO_SEGUE_SEM_CONFIRMACAO);
    else if (confirmado) this.leitura.avisar(ACESSO_CONFIRMADO);
  }

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }

  private abrir(pedido: CadastroAAbrir): void {
    this.abertura.descartar();
    this.leitura.abrir(pedido);
  }

  /** O cadastro não é lido de novo nesta tela, e o arquivo que ainda chegar não se abre. */
  private encerrar(retirada: RetiradaDoCadastro): void {
    this.leitura.retirar(retirada);
    this.abertura.descartar();
    this.anunciador.dizer('');
    this.retirado.emit();
  }

  private anunciar({ aviso, foco }: AcaoConcluida): void {
    this.anunciador.dizer(aviso);
    // Para o parecer, quem move o foco é a área de ação, depois da releitura.
    if (foco === 'aviso') this.focar(this.areaDoResultado);
  }

  private focar(area: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => area()?.nativeElement.focus(), { injector: this.injector });
  }

  private mensagemDaRetirada(): HTMLElement | null {
    return this.host.nativeElement.querySelector('sel-cadastro-retirado');
  }

  /** Depois de assumir, a nova tentativa leva ao parecer, e não ao começo da página. */
  private tituloDoParecerAssumido(): HTMLElement | null {
    if (this.leitura.acaoConcluida()?.foco !== 'parecer') return null;
    return this.host.nativeElement.querySelector('[data-titulo-do-parecer]');
  }

  private titulo(): HTMLElement | null {
    return this.host.nativeElement.ownerDocument.querySelector('h1');
  }
}
