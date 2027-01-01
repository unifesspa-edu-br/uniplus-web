import { STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';

import { ehImpedimentoPorInscricao, ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import type { ProvidenciaDaRecusa } from '../cadastro/providencia-da-recusa';
import { identificadorDaCausa } from '../../comum-das-bancas/recusas-nos-documentos';
import type { DocumentoADecidir } from '../../comum-das-bancas/documento-a-decidir';

function temDocumentoForaDaTela(
  problema: ProblemDetails,
  documentosEmTela: readonly DocumentoADecidir[],
): boolean {
  const emTela = new Set(documentosEmTela.map(({ itemId }) => itemId));
  return (problema.errors ?? []).some((causa) => {
    const id = identificadorDaCausa(causa, 'itens');
    return id !== null && !emTela.has(id);
  });
}

function tiraDaTela(problema: ProblemDetails): boolean {
  return problema.status === STATUS_HTTP.NAO_ENCONTRADO || ehImpedimentoPorInscricao(problema);
}

function leDeNovo(
  problema: ProblemDetails,
  documentosEmTela: readonly DocumentoADecidir[],
): boolean {
  if (problema.status === STATUS_HTTP.CONFLITO) return true;
  return (
    problema.status === STATUS_HTTP.RECUSA_DE_NEGOCIO &&
    temDocumentoForaDaTela(problema, documentosEmTela)
  );
}

/**
 * O que fazer com o reexame em tela depois de uma recusa: retirar os dados, porque o acesso
 * terminou; conferir o acesso, porque só a ação foi negada; ler de novo, porque a decisão mudou;
 * ou nada, porque o problema é o preenchido.
 */
export function providenciaDoReexame(
  problema: ProblemDetails,
  documentosEmTela: readonly DocumentoADecidir[],
): ProvidenciaDaRecusa {
  if (tiraDaTela(problema)) return 'retirar';
  if (ehRecusaSoDaAcao(problema)) return 'conferir';
  return leDeNovo(problema, documentosEmTela) ? 'reler' : 'nenhuma';
}
