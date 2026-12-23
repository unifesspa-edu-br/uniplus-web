import { NgTemplateOutlet } from '@angular/common';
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
  linkedSignal,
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
import { respostasFixasDaConta } from '../formulario/respostas-da-conta';
import type { AvisoDeEdicao } from '../formulario/tipos-das-edicoes-nao-salvas';
import { AvisoDeVinculoComponent } from './aviso-de-vinculo.component';
import { DiaDaConvocacao } from './dia-da-convocacao';
import { avisoDeDocumentosSemPessoa } from './documentos-sem-pessoa';
import { EnvioDaConvocacao } from './envio-da-convocacao';
import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { motivoDoBloqueio } from './motivo-do-bloqueio';
import { MudancasNosDocumentosComponent } from './mudancas-nos-documentos.component';
import { PreviaDosDocumentos } from './previa-dos-documentos';
import { type RascunhoNaTela, rascunhoNaTela } from './rascunho-na-tela';
import {
  recusasJuntoDasRespostas,
  recusasNoFormulario,
  resumoDasRecusas,
} from './recusa-da-gravacao';
import { ReleituraDaConvocacao } from './releitura-da-convocacao';
import { ResultadoDaGravacaoComponent } from './resultado-da-gravacao.component';
import { rotaDoComprovante } from './rota-do-comprovante';
import { mensagemDeSaida } from './saida-do-formulario';
import { VerificacaoDeVinculo } from './verificacao-de-vinculo';

const SEM_DOCUMENTOS =
  'Com as respostas dadas até agora, nenhum documento é pedido neste formulário.';
const AGUARDE_A_VERIFICACAO =
  'Aguarde a verificação dos documentos obrigatórios para seguir com o formulário.';
const SO_VALE_COM_NOVO_ENVIO =
  'Os arquivos desta pessoa só valem depois que você enviar o formulário de novo.';

/**
 * Um formulário que a convocação pede, como a habilitação: o curso e a modalidade da convocação, em que
 * ponto está o prazo de envio e, com o prazo aberto, o formulário com o que a pessoa já respondeu. O que
 * ela digita fica só na memória da página até ser salvo como rascunho ou enviado. Depois de enviado, não
 * há rascunho: o que ela mudar só vale com um novo envio, dentro do prazo.
 */
@Component({
  selector: 'ptl-formulario-da-convocacao-page',
  standalone: true,
  imports: [
    AcoesDaInscricaoComponent,
    AlertComponent,
    AvisoDeVinculoComponent,
    ConfirmacaoDeSaidaComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    FormularioDoCandidatoComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    MudancasNosDocumentosComponent,
    NgTemplateOutlet,
    PageHeaderComponent,
    RegiaoDeAvisoComponent,
    ResultadoDaGravacaoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    LeituraDaConvocacao,
    GravacaoDaConvocacao,
    VerificacaoDeVinculo,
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
  protected readonly cabecalho = viewChild.required(PageHeaderComponent);
  protected readonly naTela = viewChild(FormularioDoCandidatoComponent);
  private readonly saida = viewChild.required(ConfirmacaoDeSaidaComponent);
  private readonly avisoDeVinculo = viewChild(AvisoDeVinculoComponent);
  protected readonly leitura = inject(LeituraDaConvocacao);
  protected readonly gravacao = inject(GravacaoDaConvocacao);
  protected readonly vinculo = inject(VerificacaoDeVinculo);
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

  /** A versão nova do formulário, lida depois de cada envio dele e de cada mudança nos documentos. */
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
    () => this.gravacao.ocupada() || this.releitura.bloqueada(),
  );
  protected readonly naUltimaSecao = computed(() => this.naTela()?.naUltimaSecao() ?? false);
  protected readonly motivoDoBloqueio = computed(() => {
    if (!this.releitura.bloqueada()) return null;
    return motivoDoBloqueio({
      comDocumento: this.envioDeDocumentos()?.ocupado() ?? false,
      comFalha: this.releitura.falha() !== null,
      aceitaRascunho: this.leitura.carregada()?.aceitaRascunho ?? false,
      podeEnviar: this.naUltimaSecao(),
    });
  });

  /** Indefinido enquanto não há formulário lido. */
  private readonly aceitaEnvio = computed(() => this.leitura.carregada()?.aceitaEnvio);
  /** Vale antes de chegar a lista de documentos nova, que traz as ações permitidas em cada um. */
  protected readonly podeEnviarDocumentos = computed(() => {
    const aceitaEnvio = this.aceitaEnvio() ?? false;
    return aceitaEnvio && !this.gravacao.ocupada() && !this.releitura.faltaRelerOEnvio();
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

  /** A API respondeu ao pedido de desfazer, com ou sem sucesso, e falta ver na releitura como ficou. */
  protected readonly conferirODesfazer = linkedSignal({
    source: this.pedido,
    computation: () => false,
  });

  protected readonly naoEnviado = computed(() => {
    const carga = this.leitura.carregada();
    const documentos = carga?.aceitaEnvio === true && carga.alteracaoNaoEnviada;
    return { respostas: this.alterado(), documentos };
  });
  protected readonly pedeConfirmacaoAoSair = computed(() => {
    const { respostas, documentos } = this.naoEnviado();
    return respostas || documentos;
  });
  protected readonly mensagemDeSaida = computed(() =>
    mensagemDeSaida(this.naoEnviado(), this.leitura.carregada()?.aceitaRascunho ?? true),
  );

  /** As pessoas dos grupos já salvas: antes do primeiro envio, só delas a API aceita arquivo. */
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
    return recusasNoFormulario(recusa, {
      formulario: carga.formulario.formulario,
      documentos: this.previa.naTela()?.documentos ?? null,
      simulacao: rascunho.simulacao,
    });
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

  protected readonly rotaDoComprovante = rotaDoComprovante;
  protected readonly SEM_DOCUMENTOS = SEM_DOCUMENTOS;
  protected readonly AGUARDE_A_VERIFICACAO = AGUARDE_A_VERIFICACAO;
  protected readonly SO_VALE_COM_NOVO_ENVIO = SO_VALE_COM_NOVO_ENVIO;
  /** Com ela o formulário marca as recusas sem levar o foco a um campo: ele vai ao resumo. */
  protected readonly FOCO_NO_RESUMO = 'resumo-das-recusas';

  constructor() {
    this.abrirOFormularioDoEndereco();
    this.anunciarOQueMudou();
    this.releitura.acompanhar(this.rascunho);
    this.previa.acompanhar(this.naTela);
    this.vinculo.acompanharOsDocumentos();
    this.guardarOFocoSemOEnvio();
    this.acompanharODesfazer();
  }

  confirmarSaida(): boolean | Promise<boolean> {
    return !this.pedeConfirmacaoAoSair() || this.saida().confirmar();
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

  /** Com pendência, leva à primeira em vez de enviar; o que só a API sabe recusar volta dela. */
  protected enviar(): void {
    const formulario = this.naTela();
    if (!formulario || this.bloqueada()) return;
    const { conferencia } = formulario;
    if (formulario.aguardaVerificacaoDosDocumentos() || conferencia.concluirTodas() > 0) {
      conferencia.irAPrimeiraPendencia();
      return;
    }
    const rascunho = this.rascunho();
    if (rascunho) this.gravacao.enviar(rascunho);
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

  /** O aviso das mudanças sai da tela com o botão que tinha o foco, que por isso vai ao título. */
  private acompanharODesfazer(): void {
    effect(() => {
      if (!this.conferirODesfazer() || this.bloqueada()) return;
      this.conferirODesfazer.set(false);
      if (this.naoEnviado().documentos) return;
      if (!untracked(this.leitura.carregada)?.alteracaoNaoEnviada) {
        this.anuncio.dizer('Não há mudança nos documentos por enviar. Vale o seu último envio.');
      }
      this.cabecalho().focar();
    });
  }

  /**
   * Sem o envio, os botões saem da tela e o de anexar documento é desativado: o foco pode estar neles. O do
   * botão de verificar o vínculo já vai ao aviso, e fica lá.
   */
  private guardarOFocoSemOEnvio(): void {
    effect(() => {
      if (this.aceitaEnvio() !== false) return;
      const haviaFoco = this.focado() !== null;
      const conferir = (): void => {
        if (haviaFoco && !podeTerOFoco(this.focado())) this.focarOMotivoDeNaoEnviar();
      };
      afterNextRender(conferir, { injector: this.injector });
    });
  }

  private focado(): Element | null {
    return this.host.nativeElement.querySelector(':focus');
  }

  private focarOMotivoDeNaoEnviar(): void {
    if (this.vinculo.recusa() === null) this.cabecalho().focar();
    else this.avisoDeVinculo()?.focar();
  }
}

function podeTerOFoco(elemento: Element | null): boolean {
  return elemento !== null && !elemento.matches(':disabled');
}
