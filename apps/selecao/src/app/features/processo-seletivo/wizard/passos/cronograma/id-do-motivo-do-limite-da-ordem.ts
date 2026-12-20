export function idDoMotivoDoLimiteDaOrdem(
  entidade: 'fase' | 'etapa',
  direcao: -1 | 1,
  posicao: number,
): string {
  return `cr-${entidade}-${direcao === -1 ? 'subir' : 'descer'}-motivo-${posicao}`;
}
