import type { ProblemDetails } from '@uniplus/shared-core/http';
import { recusaVista, type RecusaDoCampo } from '@uniplus/shared-ui/components';

/** As recusas da chamada mostram o texto da própria API. */
export const TEXTOS_DA_CHAMADA = { prefixos: ['uniplus.ingresso.chamada.'], textos: {} };

const PERMISSAO_DO_ATO = 'permissão «Publicar documentos da fase»';

/** Publicar a chamada envia o ato de convocação, que tem permissão própria. */
export const AVISO_DE_SEM_ACESSO_AO_ATO = `Publicar a chamada envia o ato de convocação, e a sua conta não tem a ${PERMISSAO_DO_ATO}. Peça o acesso à gestão de acessos.`;

/**
 * A recusa do envio não diz o motivo quando falta o acesso na unidade da fase; a mensagem diz o que
 * conferir, sem afirmar que a fase ou o processo não existem.
 */
export const TEXTO_DO_ENVIO_SEM_ACESSO = `Não foi possível enviar o arquivo. Confira se a sua conta tem a ${PERMISSAO_DO_ATO} na unidade que conduz a fase; se não tiver, peça o acesso à gestão de acessos.`;

const DO_NUMERO: ReadonlySet<string> = new Set([
  'uniplus.ingresso.chamada.numero_invalido',
  'uniplus.ingresso.chamada.numero_ja_usado',
]);

export interface RecusasDaProposta {
  /** Vão junto do campo do número. */
  readonly numero: readonly RecusaDoCampo[];
  /** Impedem a chamada, seja qual for o número. */
  readonly gerais: readonly RecusaDoCampo[];
}

export function separarRecusasDaProposta(problema: ProblemDetails | null): RecusasDaProposta {
  const causas = recusaVista(
    problema && { problema, incerta: false },
    {},
    TEXTOS_DA_CHAMADA,
  ).gerais;
  return {
    numero: causas.filter((causa) => DO_NUMERO.has(causa.codigo)),
    gerais: causas.filter((causa) => !DO_NUMERO.has(causa.codigo)),
  };
}
