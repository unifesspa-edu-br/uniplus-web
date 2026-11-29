import type { ExigenciasDoRascunho } from '../../processo-seletivo.models';

import { comAlcanceDeTodasAsFases } from './alcance-das-exigencias';
import { todasAsExigencias } from './consulta-das-exigencias';

export const MENSAGEM_DOCUMENTO_SEM_FORMULARIO = 'Escolha o formulário que o documento usa.';

/**
 * Algum documento lido do servidor, ligado a uma fase que o cronograma já não tem, sem o formulário
 * que ele gravou: não há formulário a enviar nem fase aberta em que escolhê-lo. O documento de fase
 * do cronograma sem formulário é o caso de `algumDocumentoAguardaFormulario`.
 */
export function algumDocumentoSemFormulario(
  exigencias: ExigenciasDoRascunho,
  faseIdPorCodigo: ReadonlyMap<string, string>,
): boolean {
  const completas = comAlcanceDeTodasAsFases(exigencias, [...faseIdPorCodigo.keys()]);
  return todasAsExigencias(completas).some(
    (documento) =>
      Boolean(documento.faseIdLido) &&
      !faseIdPorCodigo.has(documento.faseCodigo) &&
      documento.formularioCodigo === null,
  );
}
