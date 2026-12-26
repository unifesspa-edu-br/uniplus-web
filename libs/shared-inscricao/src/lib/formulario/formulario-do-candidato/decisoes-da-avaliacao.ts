import { computed, linkedSignal, type Signal } from '@angular/core';

import { proximoAviso, type AvisoAoLeitorDeTela } from '@uniplus/shared-ui/components';
import { AcompanhamentoDaLista } from './acompanhamento-da-lista';
import { anunciarMudancaDaAvaliacao, type DecisaoDaAvaliacao } from './anuncios-do-formulario';
import { haArquivoEmVerificacao, situacoesEArquivosDosDocumentos } from './documentos-avaliados';
import { exigidasDe } from './documento-que-recebe';
import { arquivosAnexados, chavesComArquivoRecusado } from './documentos-anexados';
import { alteracoesPorConsiderar, documentosEmDia } from './documentos-em-dia';
import { regrasNaOrdemDaTela, semSituacaoDesconhecida } from './documentos-por-pessoa';
import { documentosDaAvaliacao, documentosDaFase, iguaisPorJson } from './documentos-na-avaliacao';
import {
  type ContagemDosObrigatorios,
  contarObrigatorios,
  type DocumentoQueFalta,
  documentosQueFaltam,
  type FontesDosDocumentosQueFaltam,
} from './documentos-que-faltam';
import type { EnvioDeDocumentos } from './envio-de-documentos';
import type { FormularioDoCandidato, FormularioNoProcesso } from './formulario-do-candidato.model';
import type { OcorrenciaSimulada } from './interpretador/regras-do-formulario';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import { type ItemDeComprovacao, regrasDeDocumentos } from './regras-de-documentos';
import {
  type AvaliacaoNaTela,
  conhecidas,
  type ModalidadesAvaliadas,
} from './modalidades-avaliadas';
import type { DocumentosConferidos } from './vigencia-das-recusas-de-documento';

/** O que as decisões da API dependem de ler do formulário. */
export interface FontesDasDecisoes {
  readonly avaliacao: Signal<AvaliacaoNaTela | null>;
  readonly formulario: Signal<FormularioDoCandidato>;
  readonly noProcesso: Signal<FormularioNoProcesso | null>;
  readonly grupos: () => Readonly<Record<string, readonly OcorrenciaSimulada[]>>;
  readonly envioDeDocumentos: Signal<EnvioDeDocumentos | null>;
  readonly permissao: Signal<PermissaoDeEdicao | null>;
}

/**
 * O que a API calculou das respostas (ADR-0143) e a tela usa: as modalidades que a inscrição define, os
 * documentos exigidos com a situação e os arquivos de cada um, e o anúncio, para o leitor de tela, do que
 * mudou. Só lê a avaliação: não guarda resposta alguma.
 */
export class DecisoesDaAvaliacao {
  /**
   * O último conjunto decidido das modalidades. Enquanto falta responder, ele fica: o conjunto que vier
   * depois é comparado com o que o candidato tinha antes de abrir a pendência.
   */
  private readonly conjuntoConhecido = linkedSignal<
    ModalidadesAvaliadas | null,
    ModalidadesAvaliadas | null
  >({
    source: computed(() => this.fontes.avaliacao()?.modalidades ?? null),
    computation: (atuais, anterior) => (conhecidas(atuais) ? atuais : (anterior?.value ?? null)),
  });
  /** O último conjunto decidido das modalidades da 2ª opção de curso, mantido como o da 1ª. */
  private readonly conjuntoConhecidoDaSegundaOpcao = linkedSignal<
    ModalidadesAvaliadas | null,
    ModalidadesAvaliadas | null
  >({
    source: computed(() => this.fontes.avaliacao()?.modalidadesSegundaOpcao ?? null),
    // Sem 2ª opção, não há conjunto a guardar: o da opção retirada não volta.
    computation: (atuais, anterior) =>
      atuais === null ? null : conhecidas(atuais) ? atuais : (anterior?.value ?? null),
  });

  /** Os documentos da fase e do código do formulário, como a avaliação da API os traz. */
  private readonly documentosDaFase = computed(
    () => {
      // O formulário só é lido com avaliação: quem hospeda consulta antes de ele ter entradas.
      const avaliacao = this.fontes.avaliacao();
      return avaliacao?.documentos == null
        ? null
        : documentosDaFase(avaliacao, this.fontes.noProcesso());
    },
    { equal: iguaisPorJson },
  );
  private readonly documentos = computed(() => this.documentosDaFase()?.documentos ?? []);
  /** Os documentos que a avaliação pede no próprio formulário; nulos antes da primeira avaliação. */
  readonly documentosDaAvaliacao = computed(
    () => {
      const daFase = this.documentosDaFase();
      return daFase === null
        ? null
        : documentosDaAvaliacao(daFase, this.fontes.formulario(), this.fontes.grupos());
    },
    { equal: iguaisPorJson },
  );
  /** As mesmas regras, na ordem em que a tela as mostra. */
  private readonly regrasDaTela = computed(() => {
    const porPessoa = this.documentosDaAvaliacao()?.porPessoa;
    return porPessoa === undefined ? [] : regrasNaOrdemDaTela(porPessoa);
  });
  /** As exigências pedidas nesta avaliação, pela chave da exigência e da ocorrência. */
  readonly exigidasPorChave = computed(() => exigidasDe(this.regrasDaTela()));
  /** Os documentos da última avaliação concluída; nulos enquanto ela se refaz ou com erro. */
  readonly documentosConferidos = computed<DocumentosConferidos | null>(() => {
    const avaliacao = this.fontes.avaliacao();
    if (!avaliacao?.documentos || avaliacao.calculando || avaliacao.erro !== null) return null;
    return { documentos: this.documentos(), regras: this.documentosDaAvaliacao()?.regras ?? [] };
  });
  /** Os documentos da fase com o que a API confirmou depois de a avaliação ser pedida. */
  private readonly documentosEmDia = computed(() => {
    const envio = this.fontes.envioDeDocumentos();
    if (envio === null) return this.documentos();
    const consideradas = this.fontes.avaliacao()?.alteracoesConsideradas;
    return documentosEmDia(this.documentos(), {
      confirmados: envio.arquivos(),
      porConsiderar: alteracoesPorConsiderar(envio.alteracoes(), consideradas),
    });
  });
  /** O que mudou na lista de documentos de uma avaliação para a outra. */
  readonly lista = new AcompanhamentoDaLista({
    documentos: computed(() => this.documentosDaFase()?.documentos ?? null),
    emDia: this.documentosEmDia,
    emRegras: (documentos) =>
      regrasDeDocumentos(documentos, this.fontes.formulario().coleta.grupos, this.fontes.grupos()),
  });
  /** A situação, quando conhecida, e os arquivos de cada exigência da fase. */
  private readonly situacaoEArquivos = computed(
    () => situacoesEArquivosDosDocumentos(this.documentosEmDia()),
    { equal: iguaisPorJson },
  );
  readonly situacoes = computed(() => this.situacaoEArquivos().situacoes);
  readonly arquivos = computed(() => this.situacaoEArquivos().arquivos);
  /** A lista de cada pessoa como a tela a escreve. */
  readonly porPessoaNaTela = computed(() => {
    const porPessoa = this.documentosDaAvaliacao()?.porPessoa;
    return porPessoa === undefined ? null : semSituacaoDesconhecida(porPessoa, this.situacoes());
  });
  private readonly anexados = computed(() => arquivosAnexados(this.arquivos()));
  private readonly recusadas = computed(() => chavesComArquivoRecusado(this.arquivos()));
  /** Os documentos obrigatórios ainda por enviar; nenhum na tela que não envia arquivo. */
  readonly documentosQueFaltam = computed<readonly DocumentoQueFalta[]>(() => {
    if (this.fontes.envioDeDocumentos() === null) return [];
    return documentosQueFaltam(this.fontesDaConta(this.regrasDaTela()));
  });
  /** Os obrigatórios de cada pessoa, pela ocorrência dela; nenhuma na tela que não envia arquivo. */
  readonly contagemPorPessoa = computed<ReadonlyMap<string, ContagemDosObrigatorios>>(() => {
    if (this.fontes.envioDeDocumentos() === null) return new Map();
    const pessoas = this.documentosDaAvaliacao()?.porPessoa.pessoas ?? [];
    return new Map(pessoas.map((p) => [p.ocorrenciaId, this.contar(p.regras)]));
  });
  /** Antes da primeira avaliação e na tela que não envia arquivo não há o que contar. */
  private readonly quantidadeQueFalta = computed(() =>
    this.fontes.envioDeDocumentos() === null || this.documentosDaAvaliacao() === null
      ? null
      : this.documentosQueFaltam().length,
  );
  /**
   * Há documento obrigatório que só o arquivo em verificação pode cumprir: a inscrição só segue depois do
   * resultado (UNI-REQ-0028). Quem hospeda usa para barrar o envio.
   */
  readonly aguardaVerificacao = computed(() => this.contar(this.regrasDaTela()).emVerificacao > 0);
  /**
   * Algum arquivo da fase, obrigatório ou não, espera o resultado: quem hospeda segue consultando a
   * avaliação enquanto isso, sobre os mesmos documentos que barram o envio.
   */
  readonly haArquivoEmVerificacao = computed(() => haArquivoEmVerificacao(this.documentosEmDia()));

  /**
   * A mesma resposta pode mudar as modalidades e os documentos: os dois vão no mesmo anúncio, e só o que
   * mudou desta vez entra nele — o anúncio de antes não volta a ser lido.
   */
  readonly anuncio = linkedSignal<DecisaoDaAvaliacao, AvisoAoLeitorDeTela>({
    source: computed(() => ({
      modalidades: this.conjuntoConhecido(),
      modalidadesDaSegundaOpcao: this.conjuntoConhecidoDaSegundaOpcao(),
      ultimaMudancaNaLista: this.lista.ultimaMudanca(),
      mudancasNaLista: this.lista.mudancas(),
      documentosQueFaltam: this.quantidadeQueFalta(),
      aguardaVerificacao: this.aguardaVerificacao(),
    })),
    computation: (atual, anterior) =>
      anterior
        ? proximoAviso(anunciarMudancaDaAvaliacao(atual, anterior.source), anterior.value)
        : proximoAviso(''),
  });

  constructor(private readonly fontes: FontesDasDecisoes) {}

  private contar(regras: readonly ItemDeComprovacao[]): ContagemDosObrigatorios {
    return contarObrigatorios(this.fontesDaConta(regras), this.recusadas());
  }

  private fontesDaConta(regras: readonly ItemDeComprovacao[]): FontesDosDocumentosQueFaltam {
    return {
      regras,
      exigidas: this.exigidasPorChave(),
      situacoes: this.situacoes(),
      arquivos: this.anexados(),
      permissao: this.fontes.permissao(),
    };
  }
}
