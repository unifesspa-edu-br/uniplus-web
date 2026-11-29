import type { ExigenciaDeDocumento, ExigenciasDoRascunho } from '../../processo-seletivo.models';
import { comAlcanceDeTodasAsFases } from './alcance-das-exigencias';
import { todasAsExigencias } from './consulta-das-exigencias';

export const MENSAGEM_DOCUMENTO_SEM_FASE = 'Escolha a fase em que o documento é exigido.';

/**
 * O id da fase em que o documento é exigido: o da fase do cronograma gravado ou, quando o
 * documento veio do servidor ligado a uma fase que o cronograma já não tem, o id que ele trouxe.
 * `null` quando nenhum dos dois existe — e então não há pedido a montar.
 */
export function faseDoDocumento(
  documento: ExigenciaDeDocumento,
  faseIdPorCodigo: ReadonlyMap<string, string>,
): string | null {
  return faseIdPorCodigo.get(documento.faseCodigo) ?? documento.faseIdLido ?? null;
}

/** Algum documento exigido, já com o alcance em todas as fases, sem fase a que o pedido o ligue. */
export function algumDocumentoSemFase(
  exigencias: ExigenciasDoRascunho,
  faseIdPorCodigo: ReadonlyMap<string, string>,
): boolean {
  const completas = comAlcanceDeTodasAsFases(exigencias, [...faseIdPorCodigo.keys()]);
  return todasAsExigencias(completas).some(
    (documento) => faseDoDocumento(documento, faseIdPorCodigo) === null,
  );
}
