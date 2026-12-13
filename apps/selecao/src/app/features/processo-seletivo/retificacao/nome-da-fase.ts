export const FASE_SEM_NOME = 'Fase sem nome';
export const FASE_SEM_NOME_INFORMADO = `${FASE_SEM_NOME} informado`;

export function nomePosicionalDaFase(
  fase: { tipoFaseNome?: string | null },
  posicao: number,
): string {
  return fase.tipoFaseNome ?? `Fase ${posicao + 1}`;
}
