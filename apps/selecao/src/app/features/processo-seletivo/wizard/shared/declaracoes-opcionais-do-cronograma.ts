import { semValoresAusentes } from './sem-valores-ausentes';

type SemValoresAusentesNasChaves<T, K extends keyof T> = Omit<T, K> & {
  [P in K]?: NonNullable<T[P]>;
};
type DeclaracoesDaEtapa = {
  condicaoDoPublico: unknown;
  regraDeDivisaoDeVotos: unknown;
  vinculosDaPreAnalise: unknown;
};

export function faseSemDeclaracoesAusentes<T extends { etapaDePreAnaliseChave: unknown }>({
  etapaDePreAnaliseChave,
  ...resto
}: T): SemValoresAusentesNasChaves<T, 'etapaDePreAnaliseChave'> {
  return { ...resto, ...semValoresAusentes({ etapaDePreAnaliseChave }) };
}

export function recursoSemDeclaracoesAusentes<T extends { formaDeAberturaDoRecurso: unknown }>({
  formaDeAberturaDoRecurso,
  ...resto
}: T): SemValoresAusentesNasChaves<T, 'formaDeAberturaDoRecurso'> {
  return { ...resto, ...semValoresAusentes({ formaDeAberturaDoRecurso }) };
}

export function etapaSemDeclaracoesAusentes<T extends DeclaracoesDaEtapa>(
  etapa: T,
): SemValoresAusentesNasChaves<T, keyof DeclaracoesDaEtapa> {
  const { condicaoDoPublico, regraDeDivisaoDeVotos, vinculosDaPreAnalise, ...resto } = etapa;
  return {
    ...resto,
    ...semValoresAusentes({ condicaoDoPublico, regraDeDivisaoDeVotos, vinculosDaPreAnalise }),
  };
}
