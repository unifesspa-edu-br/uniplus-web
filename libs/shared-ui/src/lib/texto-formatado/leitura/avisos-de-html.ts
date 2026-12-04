import type { MarkdownIt, Token } from 'markdown-it';

function dentroDeHtml(linha: number, blocos: Token[]): boolean {
  return blocos.some((bloco) => bloco.map && linha >= bloco.map[0] && linha < bloco.map[1]);
}

function trechosComHtml(
  item: Token,
  leitor: MarkdownIt,
  blocos: Token[],
  contexto: Record<string, unknown>,
): Token[] {
  let linha = item.map?.[0] ?? 0;
  const trechos = leitor.parseInline(item.content, contexto)[0].children ?? [];
  return trechos.filter((trecho) => {
    const ignorar = trecho.type === 'html_inline' && dentroDeHtml(linha, blocos);
    if (trecho.type === 'softbreak' || trecho.type === 'hardbreak') linha++;
    if (trecho.type === 'code_inline') linha += Number(trecho.meta?.['quebrasNaFonte'] ?? 0);
    return !ignorar;
  });
}

function inserirBlocos(resultado: Token[], blocos: Token[]): void {
  for (const bloco of blocos) {
    const indice = resultado.findIndex((item) => item.map && item.map[0] >= (bloco.map?.[0] ?? 0));
    resultado.splice(indice < 0 ? resultado.length : indice, 0, bloco);
  }
}

export function acrescentarHtml(
  itens: Token[],
  texto: string,
  leitor: MarkdownIt,
  contexto: Record<string, unknown>,
): Token[] {
  const blocos = leitor.parse(texto, {}).filter((item) => item.type === 'html_block');
  const resultado = [...itens];
  for (const item of resultado) {
    if (item.type === 'inline') item.children = trechosComHtml(item, leitor, blocos, contexto);
  }
  inserirBlocos(resultado, blocos);
  return resultado;
}
