import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import { gruposDeBancas, tituloDaFase } from '../bancas-do-processo';

/** Uma fase cujas análises podem distribuir pessoas entre bancas. */
export interface FaseComAnalises {
  readonly faseId: string;
  readonly titulo: string;
}

/**
 * As fases organizadas em chamadas que declaram banca, na fase ou em etapa dela, segundo o processo
 * publicado. Quais análises delas aceitam o modo, quem diz é a API.
 */
export function fasesComAnalises(
  processo: ProcessoSeletivoDto,
  nomeDaFase: (codigo: string) => string,
): readonly FaseComAnalises[] {
  const comBanca = new Set(
    gruposDeBancas(processo, nomeDaFase).flatMap((grupo) =>
      grupo.bancas.map((banca) => banca.local.faseId),
    ),
  );
  return processo.cronogramaFases
    .filter((fase) => fase.tipoFase.organizadaEmChamadas && comBanca.has(fase.id))
    .map((fase) => ({ faseId: fase.id, titulo: tituloDaFase(nomeDaFase(fase.codigo)) }));
}
