import {
  Injectable,
  type Signal,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  type AvaliacaoDaConvocacaoRequest,
  BlocoSistemaCodigo,
  ConvocacoesApi,
  type DocumentosDaInscricaoDto,
  type FormularioApresentadoDoProcessoDto,
  type IdentificacaoDoFormularioDaConvocacao,
} from '@uniplus/shared-data/selecao';
import type {
  AlteracoesDosArquivos,
  AvaliacaoNaTela,
  DependenciasDaAvaliacao,
  DocumentosAvaliados,
  RespostaFixa,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import { ConsultaDaAvaliacao } from '../formulario/consulta-da-avaliacao';
import { apresentarDocumentos } from '../formulario/documentos-da-avaliacao';
import { impressaoDasDependencias } from '../formulario/impressao-das-dependencias';
import { respostasFixasDaConta } from '../formulario/respostas-da-conta';
import { VerificacaoComAAbaVisivel } from '../formulario/verificacao-com-a-aba-visivel';
import { EnvioDaConvocacao } from './envio-da-convocacao';
import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';
import { respostasDaTela } from './rascunho-na-tela';
import { ReleituraDaConvocacao } from './releitura-da-convocacao';

/** O que a prévia lê do formulário da tela. */
export interface FormularioDaPrevia {
  simulacao(): SimulacaoDoFormulario;
  haArquivoEmVerificacao(): boolean;
}

interface PedidoDaPrevia {
  readonly formulario: IdentificacaoDoFormularioDaConvocacao;
  readonly respostas: AvaliacaoDaConvocacaoRequest;
}

/** A lista mostrada e as alterações dos arquivos que ela já considera. */
interface ListaDaPrevia {
  readonly documentos: DocumentosAvaliados;
  readonly alteracoesConsideradas: AlteracoesDosArquivos;
}

/**
 * Os documentos que a API pede diante do que está na tela, sem gravar nada. Os que vêm com o formulário
 * valem para as respostas gravadas; quando a tela difere delas, a lista é pedida à API. Provida pela página.
 */
@Injectable()
export class PreviaDosDocumentos {
  private readonly api = inject(ConvocacoesApi);
  private readonly usuario = inject(UserContextService);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly gravacao = inject(GravacaoDaConvocacao);
  private readonly releitura = inject(ReleituraDaConvocacao);
  private readonly envio = inject(EnvioDaConvocacao).envio;
  private readonly consulta = new ConsultaDaAvaliacao<PedidoDaPrevia, DocumentosDaInscricaoDto>({
    avaliar: ({ formulario, respostas }) => this.api.avaliar(formulario, respostas),
    alteracoes: () => this.alteracoesDosArquivos(),
    aplicar: (documentos, consideradas) => this.mostrar(documentos, consideradas),
  });
  private readonly verificacao = new VerificacaoComAAbaVisivel(() => this.consultarVerificacao());

  /** O formulário aberto, quando ele tem a seção de documentos: sem ela não há onde mostrar a lista. */
  private readonly carga = computed(() => {
    const carga = this.leitura.carregada();
    return carga && temSecaoDeDocumentos(carga.formulario.formulario) ? carga : null;
  });
  /** As respostas que podem mudar a lista de documentos. */
  private readonly dependencias = computed<DependenciasDaAvaliacao | null>(() => {
    const formulario = this.carga()?.formulario.formulario;
    if (!formulario) return null;
    const daConta = respostasFixasDaConta(this.usuario.user(), formulario);
    return formulario.dependenciasDaAvaliacao ?? perguntasForaDaConta(formulario, daConta);
  });
  /** Só muda com outro formulário: a lista da tela resiste ao que muda na mesma abertura. */
  private readonly identificacao = computed(() => this.carga()?.identificacao);
  private readonly lista = linkedSignal<
    IdentificacaoDoFormularioDaConvocacao | undefined,
    ListaDaPrevia | null
  >({ source: this.identificacao, computation: () => null });
  private readonly formulario = signal<Signal<FormularioDaPrevia | undefined>>(signal(undefined));
  readonly simulacaoDisponivel = computed(() => !!this.formulario()()?.simulacao());
  /** Os últimos documentos recebidos com o formulário, para só adotar os novos. */
  private recebidos: DocumentosDaInscricaoDto | null = null;
  /** As respostas a que corresponde a lista mostrada ou já pedida, numa forma comparável. */
  private impressao: string | null = null;

  readonly naTela = computed<AvaliacaoNaTela | null>(() => {
    if (this.carga() === null) return null;
    const lista = this.lista();
    return {
      modalidades: null,
      documentos: lista?.documentos ?? null,
      alteracoesConsideradas: lista?.alteracoesConsideradas,
      calculando: this.consulta.calculando(),
      erro: this.consulta.erro(),
    };
  });

  /** Passa a acompanhar o formulário da tela. Chamar ao construir a página. */
  acompanhar(formulario: Signal<FormularioDaPrevia | undefined>): void {
    this.formulario.set(formulario);
    effect(() => {
      const carga = this.carga();
      const simulacao = formulario()?.simulacao();
      untracked(() => this.conferir(carga, simulacao));
    });
    this.verificacao.acompanhar(() => {
      this.lista();
      this.consulta.respondidas();
      return formulario()?.haArquivoEmVerificacao() ?? false;
    });
  }

  /** Pede a lista outra vez com o que está preenchido agora; só ela muda na tela. */
  pedirDeNovo(): void {
    const carga = this.carga();
    const simulacao = this.formulario()()?.simulacao();
    if (carga && simulacao) this.pedir(carga, simulacao);
  }

  private conferir(
    carga: ConvocacaoCarregada | null,
    simulacao: SimulacaoDoFormulario | undefined,
  ): void {
    if (carga === null) {
      this.esquecer();
      return;
    }
    const daTela = simulacao ? impressaoDasDependencias(simulacao, this.dependencias()) : null;
    if (carga.documentos !== this.recebidos) this.adotar(carga, daTela);
    if (simulacao && daTela !== this.impressao) this.pedir(carga, simulacao);
  }

  /** Com respostas ainda não gravadas, a lista da tela fica até chegar a que as considera. */
  private adotar(carga: ConvocacaoCarregada, daTela: string | null): void {
    this.recebidos = carga.documentos;
    this.impressao = impressaoDasDependencias(carga.gravado.gravado, this.dependencias());
    this.consulta.recomecar();
    this.verificacao.recomecar();
    if (this.lista() === null || daTela === this.impressao) {
      this.mostrar(carga.documentos, this.alteracoesDosArquivos());
    }
  }

  private mostrar(
    documentos: DocumentosDaInscricaoDto,
    alteracoesConsideradas: AlteracoesDosArquivos,
  ): void {
    this.lista.set({ documentos: apresentarDocumentos(documentos), alteracoesConsideradas });
  }

  private alteracoesDosArquivos(): AlteracoesDosArquivos {
    return this.envio()?.alteracoes() ?? new Map();
  }

  private esquecer(): void {
    this.recebidos = null;
    this.impressao = null;
    this.consulta.recomecar();
  }

  private pedir(carga: ConvocacaoCarregada, simulacao: SimulacaoDoFormulario): void {
    this.impressao = impressaoDasDependencias(simulacao, this.dependencias());
    this.consulta.avancarRevisao();
    this.consulta.pedir({
      formulario: carga.identificacao,
      respostas: respostasDaTela(carga.gravado, simulacao),
    });
  }

  /**
   * Durante uma gravação ou uma releitura, os documentos chegam com ela: a consulta espera. A releitura que
   * falhou não a impede, e o resultado da verificação aparece mesmo assim.
   */
  private consultarVerificacao(): void {
    if (this.gravacao.ocupada() || this.releitura.relendo()) this.verificacao.adiar();
    else this.pedirDeNovo();
  }
}

function temSecaoDeDocumentos({ formulario }: FormularioApresentadoDoProcessoDto): boolean {
  return formulario.paginas.some(
    ({ bloco }) => bloco?.codigo === BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL,
  );
}

/**
 * A API não diz de que respostas dependem os documentos da convocação: qualquer pergunta pode mudá-los. O
 * nome e o CPF da conta não se respondem aqui, e sem eles abrir o formulário nunca salvo não consulta à toa.
 */
function perguntasForaDaConta(
  { formulario }: FormularioApresentadoDoProcessoDto,
  daConta: Readonly<Record<string, RespostaFixa>>,
): DependenciasDaAvaliacao {
  const { itens, grupos } = formulario.coleta;
  const perguntas = itens.map((item) => item.dadoCodigo).filter((dado) => !(dado in daConta));
  const dosGrupos = grupos.flatMap(({ codigo, subitens }) =>
    subitens.map((subitem) => `${codigo}.${subitem.dadoCodigo}`),
  );
  return { dados: [...perguntas, ...dosGrupos], grupos: grupos.map((grupo) => grupo.codigo) };
}
