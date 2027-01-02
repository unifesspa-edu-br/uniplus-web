import type { FormularioDaDevolucaoDto } from '@uniplus/shared-data/selecao';

import { momentoEmBelem } from '../cadastro/momento';

/** O formulário sem título é chamado pela posição dele entre os que a pré-análise confere. */
export function nomeDoFormulario({ titulo }: FormularioDaDevolucaoDto, posicao: number): string {
  return titulo ?? `formulário ${posicao + 1}`;
}

export function prazoDeEnvio({ fimDoPrazo, prazoEncerrado }: FormularioDaDevolucaoDto): string {
  if (!fimDoPrazo) return 'sem data de fim';
  const fim = momentoEmBelem(fimDoPrazo);
  return prazoEncerrado ? `encerrado em ${fim}` : `até ${fim}`;
}
