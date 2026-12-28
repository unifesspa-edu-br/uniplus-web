/** Os votos que faltam são os do mínimo exigido pela API. */
export function quantoFaltaParaEncerrar(faltam: number): string {
  if (faltam === 0) return 'Mínimo de votos alcançado';
  return faltam === 1 ? 'Falta 1 voto' : `Faltam ${faltam} votos`;
}
