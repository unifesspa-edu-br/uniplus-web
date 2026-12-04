import type { BlocoDoTexto } from '../leitura/blocos-do-texto';

type Titulo = { nivel: number; mapeado: number };

function titulos(blocos: BlocoDoTexto[]): BlocoDoTexto[] {
  return blocos.flatMap((bloco) => {
    if (bloco.tipo === 'titulo') return [bloco];
    if (bloco.tipo === 'destaque') return titulos(bloco.blocos);
    if (bloco.tipo === 'lista') return bloco.itens.flatMap(titulos);
    return [];
  });
}

function mapear(nivel: number, pilha: Titulo[], primeiro: number): number {
  while (pilha.length && pilha[pilha.length - 1].nivel > nivel) pilha.pop();
  const anterior = pilha[pilha.length - 1];
  const mapeado = Math.min(
    6,
    anterior ? anterior.mapeado + Number(nivel > anterior.nivel) : primeiro,
  );
  if (anterior?.nivel === nivel) pilha.pop();
  pilha.push({ nivel, mapeado });
  return mapeado;
}

export function niveisDeTitulo(
  blocos: BlocoDoTexto[],
  primeiro: number,
): Map<BlocoDoTexto, number> {
  const resultado = new Map<BlocoDoTexto, number>();
  const pilha: Titulo[] = [];
  for (const bloco of titulos(blocos)) {
    if (bloco.tipo === 'titulo')
      resultado.set(bloco, mapear(bloco.nivel, pilha, Math.max(2, primeiro)));
  }
  return resultado;
}
