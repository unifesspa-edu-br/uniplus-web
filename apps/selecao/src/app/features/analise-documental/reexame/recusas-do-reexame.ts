import type { RecusaDoComando } from '@uniplus/shared-core/http';
import {
  recusaVista,
  type RecusaDoCampo,
  type TabelaDeRecusas,
} from '@uniplus/shared-ui/components';

import type { DecisoesDosDocumentos } from '../../comum-das-bancas/decisoes-dos-documentos';
import type { DocumentoADecidir } from '../../comum-das-bancas/documento-a-decidir';
import type { ErrosDosDocumentos } from '../../comum-das-bancas/erros-dos-documentos';
import type { DecisaoNoPedido } from '../../comum-das-bancas/pedido-dos-documentos';
import { causasNoResumo } from '../../comum-das-bancas/recusas-nos-documentos';

const TABELA: TabelaDeRecusas = { prefixos: ['uniplus.selecao.'], textos: {} };

export interface RecusaDoReexame {
  readonly erros: ErrosDosDocumentos;
  /** As que não têm campo na tela, para o resumo. */
  readonly gerais: readonly RecusaDoCampo[];
  readonly incerta: boolean;
}

function noResumo(recusa: RecusaDoComando | null): RecusaDoReexame {
  const { gerais, incerta } = recusaVista(recusa, {}, TABELA);
  return { erros: {}, gerais, incerta };
}

/** Todas as recusas, cada uma no seu campo por posição e identificador; as demais no resumo. */
export function recusaDoReexame(
  recusa: RecusaDoComando | null,
  enviado: readonly DecisaoNoPedido[] | null,
  decisoes: DecisoesDosDocumentos,
  documentos: readonly DocumentoADecidir[],
): RecusaDoReexame {
  const problema = recusa?.problema;
  if (!problema?.errors?.length || !enviado) return noResumo(recusa);
  const { erros, restantes } = decisoes.recusas(problema.errors, enviado);
  const gerais = causasNoResumo(restantes, problema, documentos, TABELA);
  return { erros, gerais, incerta: recusa?.incerta ?? false };
}
