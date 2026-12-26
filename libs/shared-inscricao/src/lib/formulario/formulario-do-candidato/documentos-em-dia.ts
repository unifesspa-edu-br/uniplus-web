/**
 * A junção do que a avaliação da API traz com o que a API confirmou nesta página depois de a avaliação ser
 * pedida. É o que a tela mostra e conta: o cartão, os obrigatórios que faltam e a espera da verificação.
 */
import {
  type ArquivoDoDocumento,
  chaveDaExigencia,
  type DocumentoAvaliado,
  type DocumentoEmDia,
} from './documentos-avaliados';
import type { AlteracoesDosArquivos, ArquivoEnviado } from './envio-de-documentos';

/** O que a página sabe dos arquivos e a avaliação ainda pode não saber. */
export interface ArquivosNestaPagina<T = ArquivoEnviado> {
  readonly confirmados: readonly T[];
  /** As alterações que a última avaliação ainda não considera. */
  readonly porConsiderar: AlteracoesDosArquivos;
}

/** As alterações feitas depois de a avaliação ser pedida: a confirmação local só vale para elas. */
export function alteracoesPorConsiderar(
  alteracoes: AlteracoesDosArquivos,
  consideradas: AlteracoesDosArquivos = new Map(),
): AlteracoesDosArquivos {
  return new Map([...alteracoes].filter(([id, registro]) => consideradas.get(id) !== registro));
}

/**
 * Os arquivos de um documento: os da avaliação, na ordem em que a API os devolve, e em seguida os
 * confirmados que ela ainda não considera. O arquivo já considerado que ela não traz não existe mais.
 */
export function arquivosEmDia<T extends ArquivoDoDocumento>(
  avaliados: readonly T[],
  { confirmados, porConsiderar }: ArquivosNestaPagina<T>,
): readonly T[] {
  const porId = new Map(confirmados.map((a) => [a.arquivoId, a]));
  const naAvaliacao = new Set(avaliados.map((a) => a.arquivoId));
  return [
    ...avaliados.map((a) =>
      porConsiderar.get(a.arquivoId)?.tipo === 'RETIRADO'
        ? retirado(a)
        : comAConfirmacao(a, porId.get(a.arquivoId), porConsiderar.has(a.arquivoId)),
    ),
    ...confirmados.filter((a) => !naAvaliacao.has(a.arquivoId) && porConsiderar.has(a.arquivoId)),
  ];
}

/**
 * Os documentos da avaliação com os arquivos em dia. Com uma retirada que ela ainda não considera, deixa de
 * valer a situação que ela deu ao documento, aos que usam o arquivo dele e aos dispensados por um conjunto
 * em que um desses está.
 */
export function documentosEmDia(
  documentos: readonly DocumentoAvaliado[],
  pagina: ArquivosNestaPagina,
): readonly DocumentoEmDia[] {
  const alcancados = alcancadosPelaRetirada(documentos, pagina.porConsiderar);
  return documentos.map((documento) => {
    const arquivos = arquivosDoDocumentoEmDia(documento, pagina);
    return alcancados.has(documento)
      ? { ...documento, arquivos, situacao: null, atendido: false }
      : { ...documento, arquivos };
  });
}

function alcancadosPelaRetirada(
  documentos: readonly DocumentoAvaliado[],
  porConsiderar: AlteracoesDosArquivos,
): ReadonlySet<DocumentoAvaliado> {
  const comRetirada = new Set(
    documentos.filter((d) => perdeuArquivo(d, porConsiderar)).map(chaveDaExigencia),
  );
  const semArquivo = documentos.filter((d) => comRetirada.has(chaveDeQuemRecebe(d)));
  const conjuntos = new Set(semArquivo.flatMap((d) => d.grupos.map((g) => g.grupoId)));
  const dispensados = documentos.filter(
    (d) => d.dispensadoPeloGrupo && d.grupos.some((g) => conjuntos.has(g.grupoId)),
  );
  return new Set([...semArquivo, ...dispensados]);
}

function arquivosDoDocumentoEmDia(
  documento: DocumentoAvaliado,
  { confirmados, porConsiderar }: ArquivosNestaPagina,
): readonly ArquivoDoDocumento[] {
  const chave = chaveDaExigencia(documento);
  return arquivosEmDia<ArquivoDoDocumento>(documento.arquivos, {
    confirmados: confirmados.filter((a) => a.chave === chave),
    porConsiderar,
  });
}

function perdeuArquivo(
  { arquivos }: DocumentoAvaliado,
  porConsiderar: AlteracoesDosArquivos,
): boolean {
  return arquivos.some((a) => porConsiderar.get(a.arquivoId)?.tipo === 'RETIRADO');
}

/** A chave do documento que recebe o arquivo: o próprio ou aquele cujo arquivo ele usa. */
export function chaveDeQuemRecebe({
  exigenciaId,
  exigenciaDeEnvioId,
  ocorrenciaId,
}: Pick<DocumentoAvaliado, 'exigenciaId' | 'exigenciaDeEnvioId' | 'ocorrenciaId'>): string {
  return chaveDaExigencia({ exigenciaId: exigenciaDeEnvioId ?? exigenciaId, ocorrenciaId });
}

function retirado<T extends ArquivoDoDocumento>(arquivo: T): T {
  return { ...arquivo, situacao: 'RETIRADO', acoes: { ...arquivo.acoes, podeRemover: false } };
}

/**
 * O arquivo da avaliação, completado com o tamanho que a página já conhecia. A avaliação que o dá como
 * pendente por ser anterior à confirmação cede ao que a API respondeu ao confirmar.
 */
function comAConfirmacao<T extends ArquivoDoDocumento>(
  avaliado: T,
  confirmado: T | undefined,
  porConsiderar: boolean,
): T {
  if (confirmado === undefined) return avaliado;
  const atual = avaliado.situacao === 'PENDENTE' && porConsiderar ? confirmado : avaliado;
  return {
    ...avaliado,
    situacao: atual.situacao,
    confirmadoEm: atual.confirmadoEm,
    tamanhoBytes: avaliado.tamanhoBytes ?? confirmado.tamanhoBytes,
  };
}
