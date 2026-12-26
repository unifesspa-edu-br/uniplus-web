import { Injectable, computed, inject, signal } from '@angular/core';
import type {
  AvaliacaoDaInscricaoDto,
  AvaliacaoDaInscricaoRequest,
} from '@uniplus/shared-data/selecao';
import type {
  AlteracoesDosArquivos,
  AvaliacaoNaTela,
  DependenciasDaAvaliacao,
  DocumentosAvaliados,
  ModalidadesAvaliadas,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import { ConsultaDaAvaliacao } from './consulta-da-avaliacao';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { apresentarDocumentos } from './documentos-da-avaliacao';
import { impressaoDasDependencias } from './impressao-das-dependencias';

export { ESPERA_DA_CONSULTA_MS } from './consulta-da-avaliacao';
export { impressaoDasDependencias } from './impressao-das-dependencias';

/** O que a inscrição já traz para a avaliação começar sem consultar. */
export interface InicioDaAvaliacao {
  readonly processoId: string;
  readonly avaliacao: AvaliacaoDaInscricaoDto;
  readonly dependencias: DependenciasDaAvaliacao | null | undefined;
  readonly simulacao: SimulacaoDoFormulario;
  readonly oferta: string | null;
  readonly segundaOferta: string | null;
  /** As alterações dos arquivos confirmadas até a inscrição ser pedida. */
  readonly alteracoesConsideradas: AlteracoesDosArquivos;
}

/**
 * O que a avaliação que se pede agora vai descrever: a revisão das respostas e as alterações dos arquivos
 * já confirmadas. Guarda-se quando o pedido sai e vale para a resposta dele.
 */
export interface SituacaoNoPedido {
  readonly revisao: number;
  readonly alteracoes: AlteracoesDosArquivos;
}

/**
 * O que a API calcula das respostas da inscrição (ADR-0143), compartilhado pelos blocos que o mostram.
 * Consulta só quando muda uma resposta de que a avaliação depende, e avança a revisão dessas respostas:
 * uma avaliação calculada sobre respostas que já mudaram nunca sobrescreve a mais nova.
 */
@Injectable()
export class AvaliacaoDaInscricaoEstado {
  private readonly servico = inject(InscricaoDoCandidatoService);
  private alteracoesDosArquivos: () => AlteracoesDosArquivos = () => new Map();

  private readonly consulta = new ConsultaDaAvaliacao<
    AvaliacaoDaInscricaoRequest,
    AvaliacaoDaInscricaoDto
  >({
    avaliar: (corpo) => this.servico.avaliar(this.processoId, corpo),
    alteracoes: () => this.alteracoesDosArquivos(),
    aplicar: (avaliacao, consideradas) => {
      this.aplicar(avaliacao);
      this.alteracoesConsideradas.set(consideradas);
    },
  });
  private readonly modalidades = signal<ModalidadesAvaliadas | null>(null);
  private readonly modalidadesSegundaOpcao = signal<ModalidadesAvaliadas | null>(null);
  private readonly documentos = signal<DocumentosAvaliados | null>(null);
  private readonly alteracoesConsideradas = signal<AlteracoesDosArquivos>(new Map());
  /**
   * Quantas consultas já terminaram, com resultado ou com erro. Quem acompanha a verificação dos arquivos
   * reage a ela: a avaliação não muda quando a consulta falha, e a próxima ainda precisa ser agendada.
   */
  readonly respondidas = this.consulta.respondidas;

  /** O que a última avaliação trouxe, com as alterações dos arquivos que ela considera. */
  private readonly avaliada = computed(() => ({
    modalidades: this.modalidades(),
    modalidadesSegundaOpcao: this.modalidadesSegundaOpcao(),
    documentos: this.documentos(),
    alteracoesConsideradas: this.alteracoesConsideradas(),
  }));

  /** O estado que os blocos mostram; nulo antes da primeira avaliação. */
  readonly naTela = computed<AvaliacaoNaTela | null>(() => {
    const avaliada = this.avaliada();
    const calculando = this.consulta.calculando();
    const erro = this.consulta.erro();
    const vazia = avaliada.modalidades === null && avaliada.documentos === null;
    if (vazia && !calculando && erro === null) return null;
    return { ...avaliada, calculando, erro };
  });

  private processoId = '';
  private dependencias: DependenciasDaAvaliacao | null = null;
  private impressao: string | null = null;
  private oferta: string | null = null;
  private segundaOferta: string | null = null;

  /** De onde se lê, a cada consulta, o que a página já confirmou sobre os arquivos. */
  acompanhar(alteracoesDosArquivos: () => AlteracoesDosArquivos): void {
    this.alteracoesDosArquivos = alteracoesDosArquivos;
  }

  /** Parte da avaliação que veio com a inscrição, sem consultar. */
  iniciar(inicio: InicioDaAvaliacao): void {
    const { processoId, avaliacao, dependencias, simulacao, oferta, segundaOferta } = inicio;
    this.processoId = processoId;
    this.oferta = oferta;
    this.segundaOferta = segundaOferta;
    this.dependencias = dependencias ?? null;
    this.impressao = impressaoDasDependencias(simulacao, this.dependencias);
    this.consulta.recomecar();
    this.alteracoesConsideradas.set(inicio.alteracoesConsideradas);
    this.aplicar(avaliacao);
  }

  /**
   * As respostas mudaram. Só consulta se mudou uma de que a avaliação depende; o corpo é montado só
   * nesse caso.
   */
  respostasMudaram(
    simulacao: SimulacaoDoFormulario,
    corpo: () => AvaliacaoDaInscricaoRequest,
  ): void {
    if (this.dependencias === null) return;
    const impressao = impressaoDasDependencias(simulacao, this.dependencias);
    if (impressao === this.impressao) return;
    this.impressao = impressao;
    this.consulta.avancarRevisao();
    this.consulta.pedir(corpo());
  }

  /**
   * O candidato trocou a 1ª ou a 2ª opção de curso na tela, sem gravar. Cada oferta tem as próprias
   * modalidades e documentos, então a avaliação mostrada deixa de valer e a consulta sai com as ofertas
   * novas — mesmo que nenhuma resposta tenha mudado. O corpo é montado só quando uma oferta de fato mudou.
   */
  ofertaMudou(
    oferta: string | null,
    segundaOferta: string | null,
    corpo: () => AvaliacaoDaInscricaoRequest,
  ): void {
    if (oferta === this.oferta && segundaOferta === this.segundaOferta) return;
    this.descartarModalidadesQueNaoValem(oferta, segundaOferta);
    this.oferta = oferta;
    this.segundaOferta = segundaOferta;
    this.consulta.avancarRevisao();
    this.consulta.pedir(corpo());
  }

  /** Quem grava ou relê a guarda ao pedir, para aplicar a avaliação que voltar. */
  situacaoNoPedido(): SituacaoNoPedido {
    return { revisao: this.consulta.revisao(), alteracoes: this.alteracoesDosArquivos() };
  }

  /**
   * A avaliação que voltou do salvar ou da releitura. Vale só se nenhuma resposta de que ela depende
   * mudou desde que o pedido saiu: senão ela descreve respostas que o candidato já trocou.
   */
  aplicarDaGravacao(avaliacao: AvaliacaoDaInscricaoDto, pedido: SituacaoNoPedido): void {
    if (pedido.revisao !== this.consulta.revisao()) return;
    this.consulta.dispensar();
    this.aplicar(avaliacao);
    this.alteracoesConsideradas.set(pedido.alteracoes);
  }

  tentarDeNovo(): void {
    this.consulta.repetir();
  }

  /**
   * Consulta de novo com as respostas da tela: o que mudou foi o que o candidato enviou ou removeu, e a
   * situação de cada documento vem da avaliação. Vale sobre a que está à vista, mesmo a inicial.
   */
  reavaliar(corpo: () => AvaliacaoDaInscricaoRequest): void {
    this.consulta.avancarRevisao();
    this.consulta.pedir(corpo());
  }

  // As modalidades de uma opção cujo curso mudou não valem para o curso novo, e com duas opções elas
  // estão sob o título do curso: não ficam à vista enquanto a nova avaliação não chega.
  private descartarModalidadesQueNaoValem(
    oferta: string | null,
    segundaOferta: string | null,
  ): void {
    if (segundaOferta !== this.segundaOferta) this.modalidadesSegundaOpcao.set(null);
    const primeiraMudou = oferta !== this.oferta;
    if (primeiraMudou && (segundaOferta !== null || this.segundaOferta !== null)) {
      this.modalidades.set(null);
    }
  }

  private aplicar(avaliacao: AvaliacaoDaInscricaoDto): void {
    this.modalidades.set({
      ...avaliacao.modalidades,
      situacao: avaliacao.modalidades.situacao?.codigo ?? null,
    });
    const segunda = avaliacao.modalidadesSegundaOpcao;
    this.modalidadesSegundaOpcao.set(
      segunda ? { ...segunda, situacao: segunda.situacao?.codigo ?? null } : null,
    );
    this.documentos.set(apresentarDocumentos(avaliacao.documentos));
  }
}
