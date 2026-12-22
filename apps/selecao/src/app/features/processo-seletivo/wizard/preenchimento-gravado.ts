import type { DefinirPreenchimentoDasVagasRequest } from '@uniplus/shared-data/selecao';

import { normalizarLinhasDoQuadro } from '../retificacao/vagas/normalizar-linhas-do-quadro';
import { regraEscolhida, type RegraEscolhida } from './documento/regra-escolhida';

/** O preenchimento das vagas que o servidor tem; uma regra nula é a que ficou sem escolha. */
export interface PreenchimentoGravado {
  readonly regraDeOcupacao: RegraEscolhida | null;
  readonly ordemDeOcupacao: readonly string[];
  readonly regraDoQuadroDeRemanejamento: RegraEscolhida | null;
  readonly quadroDeRemanejamento: ReturnType<typeof normalizarLinhasDoQuadro>;
  readonly regraDoMomentoDoRemanejamento: RegraEscolhida | null;
}

/** Vale para o preenchimento lido do processo e para o que o servidor acaba de aceitar. */
export function preenchimentoGravadoDe(
  preenchimento: DefinirPreenchimentoDasVagasRequest,
): PreenchimentoGravado {
  return {
    regraDeOcupacao: regraEscolhida(preenchimento.regraDeOcupacao),
    ordemDeOcupacao: preenchimento.ordemDeOcupacao ?? [],
    regraDoQuadroDeRemanejamento: regraEscolhida(preenchimento.regraDoQuadroDeRemanejamento),
    quadroDeRemanejamento: normalizarLinhasDoQuadro(preenchimento.quadroDeRemanejamento ?? []),
    regraDoMomentoDoRemanejamento: regraEscolhida(preenchimento.regraDoMomentoDoRemanejamento),
  };
}
