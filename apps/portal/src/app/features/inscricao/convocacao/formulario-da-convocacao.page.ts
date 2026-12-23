import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import type { IdentificacaoDoFormularioDaConvocacao } from '@uniplus/shared-data/selecao';
import {
  type ErroDoServidor,
  FormularioDoCandidatoComponent,
} from '@uniplus/shared-inscricao/formulario';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { codigoComNome, conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import { AcoesDaInscricaoComponent } from '../formulario/acoes-da-inscricao.component';
import { ConfirmacaoDeSaidaComponent } from '../formulario/confirmacao-de-saida.component';
import { formularioAlterado } from '../formulario/edicoes-nao-salvas';
import { codigoDoCampoDoAviso } from '../formulario/orientacao-do-aviso-de-edicao';
import { PendenciasDaInscricaoComponent } from '../formulario/pendencias-da-inscricao.component';
import { respostasFixasDaConta } from '../formulario/respostas-da-conta';
import type { AvisoDeEdicao } from '../formulario/tipos-das-edicoes-nao-salvas';
import { AvisosDoConflitoComponent } from './avisos-do-conflito.component';
import { DiaDaConvocacao } from './dia-da-convocacao';
import { avisoDeDocumentosSemPessoa } from './documentos-sem-pessoa';
import { EnvioDaConvocacao } from './envio-da-convocacao';
import { GravacaoDoRascunho } from './gravacao-do-rascunho';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { PreviaDosDocumentos } from './previa-dos-documentos';
import { type RascunhoNaTela, rascunhoNaTela } from './rascunho-na-tela';
import {
  recusasJuntoDasRespostas,
  recusasNoFormulario,
  resumoDasRecusas,
} from './recusa-do-rascunho';
import { ReleituraDaConvocacao } from './releitura-da-convocacao';

const SEM_DOCUMENTOS =
  'Com as respostas dadas até agora, nenhum documento é pedido neste formulário.';
const AGUARDE_A_VERIFICACAO =
  'Aguarde a verificação dos documentos obrigatórios para seguir com o formulário.';
const AGUARDE_O_DOCUMENTO =
  'Aguarde o documento terminar de ser enviado ou removido para salvar o rascunho.';
const ATUALIZE_ANTES_DE_SALVAR = 'Para salvar o rascunho, use antes «Tentar novamente».';

/**
 * Um formulário que a convocação pede, como a habilitação: o curso e a modalidade da convocação, em que
 * ponto está o prazo de envio e, com o prazo aberto, o formulário com o que a pessoa já respondeu. O que
 * ela digita fica só na memória da página até ser salvo como rascunho.
 */
@Component({
  selector: 'ptl-formulario-da-convocacao-page',
  standalone: true,
  imports: [
    AcoesDaInscricaoComponent,
    AlertComponent,
    AvisosDoConflitoComponent,
    ConfirmacaoDeSaidaComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    FormularioDoCandidatoComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    PendenciasDaInscricaoComponent,
    RegiaoDeAvisoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    LeituraDaConvocacao,
    GravacaoDoRascunho,
    DiaDaConvocacao,
    EnvioDaConvocacao,
    ReleituraDaConvocacao,
    PreviaDosDocumentos,
  ],
  templateUrl: './formulario-da-convocacao.page.html',
  styleUrl: './formulario-da-convocacao.page.css',
})
export class FormularioDaConvocacaoPage {
  private readonly usuario = inject(UserContextService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cabecalho = viewChild.required(PageHeaderComponent);
  protected readonly naTela = viewChild(FormularioDoCandidatoComponent);
  private readonly saida = viewChild.required(ConfirmacaoDeSaidaComponent);
  private readonly resultado = viewChild<ElementRef<HTMLElement>>('resultado');
  protected readonly leitura = inject(LeituraDaConvocacao);
  protected readonly gravacao = inject(GravacaoDoRascunho);
  protected readonly dia = inject(DiaDaConvocacao);
  protected readonly envioDeDocumentos = inject(EnvioDaConvocacao).envio;
  protected readonly previa = inject(PreviaDosDocumentos);
  private readonly releitura = inject(ReleituraDaConvocacao);
  protected readonly anuncio = new AnunciadorAoLeitorDeTela();

  readonly processoId = input.required<string>();
  readonly convocacaoId = input.required<string>();
  /** O código do formulário na convocação. */
  readonly codigo = input.required<string>();

  private readonly pedido = computed<IdentificacaoDoFormularioDaConvocacao>(() => ({
    processoSeletivoId: this.processoId(),
    convocacaoId: this.convocacaoId(),
    formularioCodigo: this.codigo(),
  }));

  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const estado = this.leitura.estado();
      return estado.tipo === 'falha' ? estado.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recusada: computed(() => this.leitura.estado().tipo === 'inexistente'),
    recarregar: () => this.leitura.abrir(this.pedido()),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  /** A versão nova do formulário, lida depois de cada envio ou remoção de documento. */
  protected readonly atualizacao = acompanharLeitura({
    falha: this.releitura.falha,
    pendente: this.releitura.relendo,
    recarregar: () => this.releitura.reler(),
    destino: () => {
      const pagina = this.host.nativeElement;
      const salvar = pagina.querySelector<HTMLElement>('ptl-acoes-da-inscricao button');
      return salvar ?? pagina.querySelector('h1');
    },
  });
  protected readonly bloqueada = computed(
    () => this.gravacao.salvando() || this.releitura.bloqueada(),
  );
  protected readonly motivoDoBloqueio = computed(() => {
    if (!this.releitura.bloqueada()) return null;
    return this.releitura.falha() === null ? AGUARDE_O_DOCUMENTO : ATUALIZE_ANTES_DE_SALVAR;
  });

  /** Vale antes de chegar a lista de documentos nova, que traz as ações permitidas em cada um. */
  protected readonly podeEnviarDocumentos = computed(() => {
    const prazoAberto = this.leitura.carregada()?.situacao.mostraFormulario ?? false;
    return prazoAberto && !this.gravacao.salvando();
  });

  protected readonly respostasFixas = computed(() =>
    respostasFixasDaConta(
      this.usuario.user(),
      this.leitura.carregada()?.formulario.formulario ?? null,
    ),
  );
  protected readonly modalidade = computed(() => {
    const convocacao = this.leitura.carregada()?.convocacao;
    return convocacao ? codigoComNome(convocacao.modalidadeCodigo, convocacao.modalidadeNome) : '';
  });

  private readonly rascunho = computed<RascunhoNaTela | null>(() => {
    const carga = this.leitura.carregada();
    const formulario = this.naTela();
    if (!carga || !formulario) return null;
    const preenchimento = {
      simulacao: formulario.simulacao(),
      termosAceitos: formulario.termosAceitos(),
    };
    return rascunhoNaTela(carga.gravado, preenchimento, this.respostasFixas());
  });
  protected readonly alterado = computed(() => {
    const rascunho = this.rascunho();
    return rascunho !== null && formularioAlterado(rascunho.edicao);
  });

  /** As pessoas dos grupos já salvas: só delas a API aceita arquivo. */
  protected readonly ocorrenciasGravadas = computed(() => {
    const grupos = this.leitura.carregada()?.gravado.gravado.grupos ?? {};
    return new Set(Object.values(grupos).flatMap((lista) => (lista ?? []).map(({ id }) => id)));
  });

  protected readonly documentosSemPessoa = avisoDeDocumentosSemPessoa({
    abertura: this.pedido,
    naTela: computed(() => this.naTela()?.simulacao().grupos),
    gravadas: this.ocorrenciasGravadas,
    formulario: computed(() => {
      const carga = this.leitura.carregada();
      return carga?.mostraFormulario ? carga.formulario.formulario : null;
    }),
    documentos: computed(() => this.previa.naTela()?.documentos ?? null),
  });

  private readonly recusas = computed(() => {
    const recusa = this.gravacao.recusa();
    const carga = this.leitura.carregada();
    const rascunho = this.rascunho();
    if (!recusa || !carga || !rascunho) return [];
    return recusasNoFormulario(recusa, carga.formulario.formulario, rascunho.simulacao);
  });
  /** Só muda quando o conteúdo muda: o formulário trata uma lista nova como outra recusa. */
  protected readonly recusasDasRespostas = computed<readonly ErroDoServidor[]>(
    () => recusasJuntoDasRespostas(this.recusas()),
    { equal: conteudoIgualSemOrdemDeChaves },
  );
  protected readonly resumoDasRecusas = computed(() =>
    resumoDasRecusas(this.recusas(), this.naTela()?.errosVigentes() ?? []),
  );

  private readonly anuncioDaSituacao = computed(() => {
    const situacao = this.leitura.carregada()?.situacao;
    return situacao ? `${situacao.titulo}. ${situacao.texto}` : null;
  });
  private readonly anuncioDosDocumentos = computed(() => {
    const aviso = this.documentosSemPessoa();
    return aviso ? `${aviso.titulo}. ${aviso.pedido} ${aviso.orientacao}` : null;
  });

  protected readonly SEM_DOCUMENTOS = SEM_DOCUMENTOS;
  protected readonly AGUARDE_A_VERIFICACAO = AGUARDE_A_VERIFICACAO;
  /** Com ela o formulário marca as recusas sem levar o foco a um campo: ele vai ao resumo. */
  protected readonly FOCO_NO_RESUMO = 'resumo-das-recusas';

  constructor() {
    this.abrirOFormularioDoEndereco();
    this.anunciarOQueMudou();
    this.focarOResultado();
    this.releitura.acompanhar(this.rascunho);
    this.previa.acompanhar(this.naTela);
  }

  confirmarSaida(): boolean | Promise<boolean> {
    return !this.alterado() || this.saida().confirmar();
  }

  protected salvar(depoisDeSalvar?: () => void): void {
    const rascunho = this.rascunho();
    if (rascunho && !this.bloqueada()) this.gravacao.salvar(rascunho, depoisDeSalvar);
  }

  protected salvarESair(): void {
    this.salvar(() => {
      void this.router.navigate(['/inscricao'], { state: { rascunhoSalvo: true } });
    });
  }

  protected irAoAviso(aviso: AvisoDeEdicao): void {
    const navegacao = this.naTela()?.navegacao;
    if (aviso.ocorrenciaRemovida) navegacao?.irAoInicioDoGrupo(aviso.codigo);
    else navegacao?.irAoCampo(this.campoDoAviso(aviso));
  }

  private campoDoAviso(aviso: AvisoDeEdicao): string {
    if (!aviso.ocorrenciaId) return codigoDoCampoDoAviso(aviso, this.leitura.formularios());
    return [aviso.codigo, aviso.ocorrenciaId, aviso.campoDoGrupo].filter(Boolean).join('.');
  }

  /** O roteador reaproveita a página ao ir de uma convocação para outra: cada endereço abre de novo. */
  private abrirOFormularioDoEndereco(): void {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => {
        this.gravacao.recomecar();
        this.leitura.abrir(pedido);
      });
      afterNextRender(() => this.cabecalho().focar(), { injector: this.injector });
    });
  }

  /**
   * A situação e o aviso dos documentos usam a mesma região e podem mudar juntos: com a tela pronta, os
   * que mudaram são ditos de uma vez, para um não apagar o outro.
   */
  private anunciarOQueMudou(): void {
    let anteriores: readonly (string | null)[] = [];
    afterRenderEffect(() => {
      const atuais = [this.anuncioDaSituacao(), this.anuncioDosDocumentos()];
      const novos = atuais.filter((texto, i) => texto !== null && texto !== anteriores[i]);
      anteriores = atuais;
      if (novos.length > 0) untracked(() => this.anuncio.dizer(novos.join(' ')));
    });
  }

  private focarOResultado(): void {
    effect(() => {
      if (this.gravacao.recusa() === null && this.gravacao.conflito() === null) return;
      const focar = (): void => this.resultado()?.nativeElement.focus();
      afterNextRender(focar, { injector: this.injector });
    });
  }
}
