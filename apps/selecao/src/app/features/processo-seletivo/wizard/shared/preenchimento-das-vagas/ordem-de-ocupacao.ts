export function colocarNaPosicao(
  ordem: readonly string[],
  codigo: string,
  posicao: number,
): readonly string[] {
  const indice = ordem.indexOf(codigo);
  if (indice < 0 || !Number.isFinite(posicao)) return ordem;
  const destino = Math.max(0, Math.min(ordem.length - 1, Math.trunc(posicao) - 1));
  if (indice === destino) return ordem;
  const resultado = [...ordem];
  resultado.splice(indice, 1);
  resultado.splice(destino, 0, codigo);
  return resultado;
}

export function moverNaOrdem(
  ordem: readonly string[],
  codigo: string,
  sentido: 'subir' | 'descer',
): readonly string[] {
  const indice = ordem.indexOf(codigo);
  return indice < 0
    ? ordem
    : colocarNaPosicao(ordem, codigo, indice + (sentido === 'subir' ? 0 : 2));
}

export function rotuloDoBotao(
  sentido: 'subir' | 'descer',
  codigo: string,
  posicao: number,
  total: number,
): string {
  return `${sentido === 'subir' ? 'Subir' : 'Descer'} ${codigo}, posição ${posicao} de ${total}`;
}
