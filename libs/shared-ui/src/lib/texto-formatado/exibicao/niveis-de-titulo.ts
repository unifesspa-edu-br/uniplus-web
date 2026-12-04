import type { BlocoDoTexto } from '../leitura/blocos-do-texto';

function coletarNiveis(blocos: BlocoDoTexto[], niveis: Set<number>): void {
  for (const bloco of blocos) {
    if (bloco.tipo === 'titulo') niveis.add(bloco.nivel);
    if (bloco.tipo === 'destaque') coletarNiveis(bloco.blocos, niveis);
    if (bloco.tipo === 'lista') {
      for (const item of bloco.itens) coletarNiveis(item, niveis);
    }
  }
}

export function niveisDeTitulo(blocos: BlocoDoTexto[], primeiro: number): number[] {
  const niveis = new Set<number>();
  coletarNiveis(blocos, niveis);
  return [...niveis]
    .sort((a, b) => a - b)
    .reduce<number[]>((resultado, nivel, posto) => {
      resultado[nivel] = Math.max(2, Math.min(6, primeiro + posto));
      return resultado;
    }, []);
}
