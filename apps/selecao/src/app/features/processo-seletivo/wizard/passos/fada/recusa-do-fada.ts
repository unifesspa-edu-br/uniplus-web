import {
  distribuirCausas,
  paginaDoErro,
  type ProblemDetails,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import { textoDaRecusaNoResumo } from '../../shared/recusas/texto-da-recusa-no-resumo';

/** Os campos do passo que mostram, junto de si, a recusa do servidor. */
export type CampoDoFada = 'regra' | 'fator' | 'teto' | 'baseLegal' | 'dadoElegibilidade';

export const RECUSAS_NOS_CAMPOS = 'A mensagem de cada recusa de campo está junto do campo.';

/** O campo do passo pelo início do campo da API: `regra.codigo` e `baseLegal.id` são da regra e da base. */
const CAMPO_DA_API: ReadonlyMap<string, CampoDoFada> = new Map([
  ['regra', 'regra'],
  ['fator', 'fator'],
  ['teto', 'teto'],
  ['baseLegal', 'baseLegal'],
  ['dadoElegibilidadeCodigo', 'dadoElegibilidade'],
]);

function inicioDoCampo(campo: string): string {
  const fim = [...campo].findIndex((letra) => letra === '.' || letra === '[');
  return fim === -1 ? campo : campo.slice(0, fim);
}

/** O campo do passo à vista que corresponde ao campo da API; `null` leva a causa à mensagem do passo. */
function campoNaTela(campo: string, camposNaTela: ReadonlySet<CampoDoFada>): CampoDoFada | null {
  const doPasso = CAMPO_DA_API.get(inicioDoCampo(campo));
  return doPasso !== undefined && camposNaTela.has(doPasso) ? doPasso : null;
}

/**
 * A recusa da gravação repartida: a causa de um campo que está na tela fica junto dele; as demais
 * (sem campo, de campo que o passo não tem ou que não está à vista) vão para a mensagem do passo.
 * Nenhuma causa se perde. O título só aparece quando a resposta não traz causa nenhuma. Na falha
 * do servidor (5xx) as causas não descrevem o que a pessoa preencheu: fica só o título.
 */
export function recusaDoFada(
  problema: ProblemDetails,
  titulo: string,
  camposNaTela: ReadonlySet<CampoDoFada>,
) {
  const { porCampo, gerais } = distribuirCausas(causasDoPasso(problema), (campo) =>
    campoNaTela(campo, camposNaTela),
  );
  const aviso = porCampo.size > 0 ? [RECUSAS_NOS_CAMPOS] : [];
  const mensagens = [...aviso, ...gerais.map((causa) => textoDaCausa(problema, causa))];
  return {
    porCampo: recusasPorCampo(problema, porCampo),
    mensagens: mensagens.length > 0 ? mensagens : [titulo],
  };
}

/** Na falha do servidor (5xx) as causas não descrevem o que a pessoa preencheu. */
function causasDoPasso(problema: ProblemDetails): ProblemDetails['errors'] {
  return problema.status >= 500 ? [] : problema.errors;
}

function recusaDaCausa(problema: ProblemDetails, causa: ProblemValidationError): RecusaDoCampo {
  return {
    codigo: causa.code,
    mensagem: causa.message,
    pagina: paginaDoErro(problema, causa.code),
  };
}

function textoDaCausa(problema: ProblemDetails, causa: ProblemValidationError): string {
  return textoDaRecusaNoResumo(recusaDaCausa(problema, causa));
}

function recusasPorCampo(
  problema: ProblemDetails,
  causas: ReadonlyMap<CampoDoFada, readonly ProblemValidationError[]>,
): ReadonlyMap<CampoDoFada, readonly RecusaDoCampo[]> {
  return new Map(
    [...causas].map(([campo, lista]) => [
      campo,
      lista.map((causa) => recusaDaCausa(problema, causa)),
    ]),
  );
}
