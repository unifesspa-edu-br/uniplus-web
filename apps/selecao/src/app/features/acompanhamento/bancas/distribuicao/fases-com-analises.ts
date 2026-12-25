import type { AnaliseComBancasDoProcessoDto } from '@uniplus/shared-data/selecao';

import { tituloDaFase } from '../bancas-do-processo';

/** Uma fase cujas análises podem distribuir pessoas entre bancas. */
export interface FaseComAnalises {
  readonly faseId: string;
  readonly titulo: string;
  readonly nomesDasEtapas: ReadonlyMap<string, string>;
}

/**
 * As fases organizadas em chamadas em que a unidade cuida de alguma banca, na fase ou em etapa
 * dela. Quais análises delas aceitam o modo, quem diz é a API.
 */
export function fasesComAnalises(
  analises: readonly AnaliseComBancasDoProcessoDto[],
): readonly FaseComAnalises[] {
  const fases = new Map<string, FaseComAnalises & { nomesDasEtapas: Map<string, string> }>();
  for (const { fase, etapa } of analises.filter((analise) => analise.fase.organizadaEmChamadas)) {
    const lida = fases.get(fase.id) ?? {
      faseId: fase.id,
      titulo: tituloDaFase(fase.nome),
      nomesDasEtapas: new Map<string, string>(),
    };
    if (etapa) lida.nomesDasEtapas.set(etapa.id, etapa.nome);
    fases.set(fase.id, lida);
  }
  return [...fases.values()];
}
