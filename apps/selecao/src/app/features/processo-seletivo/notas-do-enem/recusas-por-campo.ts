import { recusasDoProblema, type ProblemDetails } from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

/** Os campos do pedido de importação que dizem a que parte do envio o arquivo responde. */
export const CAMPOS_DA_PARTE: readonly string[] = ['envioId', 'numeroDaParte'];

/**
 * As causas do problema que apontam algum dos campos, na ordem da API, prontas para o bloco da
 * recusa junto ao campo. A página que explica o código sai do `type` do problema.
 */
export function recusasPorCampo(
  problema: ProblemDetails,
  campos: readonly string[],
): readonly RecusaDoCampo[] {
  return recusasDoProblema(problema)
    .deCampo.filter((recusa) => campos.includes(recusa.campo))
    .map(({ codigo, mensagem, pagina }) => ({ codigo, mensagem, pagina }));
}
