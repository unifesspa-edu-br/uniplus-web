import { exigenciaAtendida } from './atendimento-das-exigencias';
import { chaveDaExigencia, type DocumentoAvaliado } from './documentos-avaliados';
import { apontaODocumento } from './envio-de-documentos';
import type { ItemDeComprovacao } from './regras-de-documentos';

/** O que a última avaliação concluída diz dos documentos. */
export interface DocumentosConferidos {
  readonly documentos: readonly DocumentoAvaliado[];
  readonly regras: readonly ItemDeComprovacao[];
}

interface DocumentoAcompanhado {
  readonly documento: DocumentoAvaliado;
  /** A situação quando apareceu pela primeira vez desde a chegada das recusas. */
  readonly primeira: string;
  readonly atual: string;
}

/** Os documentos vistos desde a chegada das recusas, pela chave da exigência e da ocorrência. */
export type DocumentosAcompanhados = ReadonlyMap<string, DocumentoAcompanhado>;

const PENDENTE = 'PENDENTE';
const ATENDIDA = 'ATENDIDA';
const FORA_DA_LISTA = 'FORA_DA_LISTA';

/** Soma a avaliação concluída ao que já se acompanhava; sem ela, nada muda. */
export function acompanharDocumentos(
  anteriores: DocumentosAcompanhados,
  conferidos: DocumentosConferidos | null,
): DocumentosAcompanhados {
  if (conferidos === null) return anteriores;
  const atuais = situacoesDos(conferidos);
  const acompanhados = new Map<string, DocumentoAcompanhado>();
  for (const [chave, anterior] of anteriores) {
    acompanhados.set(chave, { ...anterior, atual: atuais.get(chave)?.atual ?? FORA_DA_LISTA });
  }
  for (const [chave, novo] of atuais) {
    if (!acompanhados.has(chave)) acompanhados.set(chave, novo);
  }
  return acompanhados;
}

function situacoesDos({ documentos, regras }: DocumentosConferidos): DocumentosAcompanhados {
  const atendidas = new Set(
    documentos.filter((d) => d.exigido && d.atendido).map((d) => chaveDaExigencia(d)),
  );
  return new Map(
    documentos.map((documento) => {
      const situacao = situacaoDe(documento, regras, atendidas);
      return [chaveDaExigencia(documento), { documento, primeira: situacao, atual: situacao }];
    }),
  );
}

function situacaoDe(
  documento: DocumentoAvaliado,
  regras: readonly ItemDeComprovacao[],
  atendidas: ReadonlySet<string>,
): string {
  if (!documento.exigido) return documento.situacao.rotulo;
  return exigenciaAtendida(chaveDaExigencia(documento), regras, atendidas) ? ATENDIDA : PENDENTE;
}

/**
 * A recusa de um documento vale enquanto a pessoa não resolve a causa: enquanto o documento apontado
 * não apareceu na lista, enquanto algum dos que ela alcança está pendente ou enquanto todos seguem
 * como estavam quando ela chegou. Ela alcança o documento apontado e os que usam o arquivo dele.
 */
export function recusaDeDocumentoVale(
  campo: string,
  acompanhados: DocumentosAcompanhados,
): boolean {
  const vistos = [...acompanhados.values()];
  const apontados = vistos.filter(({ documento }) => apontaODocumento(campo, documento));
  if (apontados.length === 0) return true;
  const alcancados = [...apontados, ...vistos.filter((v) => usaOArquivoDe(campo, v.documento))];
  return (
    alcancados.some((d) => d.atual === PENDENTE) || alcancados.every((d) => d.atual === d.primeira)
  );
}

function usaOArquivoDe(campo: string, documento: DocumentoAvaliado): boolean {
  const { exigenciaDeEnvioId, ocorrenciaId } = documento;
  return (
    !!exigenciaDeEnvioId &&
    apontaODocumento(campo, { exigenciaId: exigenciaDeEnvioId, ocorrenciaId })
  );
}
