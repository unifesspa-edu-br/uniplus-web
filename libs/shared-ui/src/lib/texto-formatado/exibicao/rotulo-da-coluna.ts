import type { TrechoDoTexto } from '../leitura/blocos-do-texto';

function textoDosTrechos(trechos: TrechoDoTexto[]): string {
  return trechos
    .map((trecho) => {
      if (trecho.tipo === 'quebraDeLinha') return ' ';
      if ('texto' in trecho) return trecho.texto;
      return textoDosTrechos(trecho.trechos);
    })
    .join('');
}

export function rotuloDaColuna(cabecalho: TrechoDoTexto[][], indice: number): string | null {
  return (
    textoDosTrechos(cabecalho[indice] ?? [])
      .replace(/\s+/g, ' ')
      .trim() || null
  );
}
