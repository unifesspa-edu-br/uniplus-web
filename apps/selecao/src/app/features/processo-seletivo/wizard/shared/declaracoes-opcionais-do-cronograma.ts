const DECLARACOES_DA_ETAPA = [
  'condicaoDoPublico',
  'regraDeDivisaoDeVotos',
  'vinculosDaPreAnalise',
  'unidadeDasBancasId',
] as const;

export type DeclaracaoDaEtapa = (typeof DECLARACOES_DA_ETAPA)[number];

type SemValoresAusentesNasChaves<T, K extends keyof T> = Omit<T, K> & {
  [P in K]?: NonNullable<T[P]>;
};

function semAsChavesAusentes<T extends object, K extends keyof T>(
  origem: T,
  chaves: readonly K[],
): SemValoresAusentesNasChaves<T, K> {
  const opcionais: readonly PropertyKey[] = chaves;
  return Object.fromEntries(
    Object.entries(origem).filter(([chave, valor]) => valor != null || !opcionais.includes(chave)),
  ) as SemValoresAusentesNasChaves<T, K>;
}

export function faseSemDeclaracoesAusentes<T extends { etapaDePreAnaliseChave: unknown }>(fase: T) {
  return semAsChavesAusentes(fase, ['etapaDePreAnaliseChave']);
}

export function recursoSemDeclaracoesAusentes<T extends { formaDeAberturaDoRecurso: unknown }>(
  recurso: T,
) {
  return semAsChavesAusentes(recurso, ['formaDeAberturaDoRecurso']);
}

export function etapaSemDeclaracoesAusentes<T extends Record<DeclaracaoDaEtapa, unknown>>(
  etapa: T,
) {
  return semAsChavesAusentes(etapa, DECLARACOES_DA_ETAPA);
}
