import type { Token } from 'markdown-it';
import type { BlocoDoTexto } from './blocos-do-texto';
import type { TipoDeDestaque } from './destaques';
import { montarTrechos } from './montar-trechos';
import { montarTabela } from './montar-tabela';

function fimDoBloco(itens: Token[], inicio: number): number {
  let profundidade = 1;
  let posicao = inicio + 1;
  while (posicao < itens.length && profundidade > 0) {
    profundidade += itens[posicao].nesting;
    posicao++;
  }
  return posicao - 1;
}

function montarItensDaLista(itens: Token[], nivel: number, linhas: string[]): BlocoDoTexto[][] {
  const resultado: BlocoDoTexto[][] = [];
  for (let i = 0; i < itens.length; i++) {
    if (itens[i].type !== 'list_item_open') continue;
    const fim = fimDoBloco(itens, i);
    resultado.push(montarBlocos(itens.slice(i + 1, fim), nivel + 1, linhas));
    i = fim;
  }
  return resultado;
}

function montarLista(
  itens: Token[],
  abertura: Token,
  nivel: number,
  linhas: string[],
): BlocoDoTexto {
  return {
    tipo: 'lista',
    numerada: abertura.type === 'ordered_list_open',
    inicio: Number(abertura.attrGet('start') ?? 1),
    itens: montarItensDaLista(itens, nivel, linhas),
  };
}

function montarParagrafo(itens: Token[], abertura: Token): BlocoDoTexto {
  const inline = itens.find((item) => item.type === 'inline');
  const trechos = montarTrechos(inline?.children ?? []);
  const nivel = Number(abertura.tag.slice(1));
  if (abertura.type === 'heading_open' && nivel <= 4)
    return { tipo: 'titulo', nivel: nivel as 1 | 2 | 3 | 4, trechos };
  if (nivel > 4)
    return { tipo: 'paragrafo', trechos: [{ tipo: 'texto', texto: inline?.content ?? '' }] };
  return { tipo: 'paragrafo', trechos };
}

const MONTADORES: Record<
  string,
  (itens: Token[], abertura: Token, nivel: number, linhas: string[]) => BlocoDoTexto
> = {
  paragraph_open: montarParagrafo,
  heading_open: montarParagrafo,
  alert_open: (itens, abertura, nivel, linhas) => ({
    tipo: 'destaque',
    destaque: abertura.markup as TipoDeDestaque,
    blocos: montarBlocos(
      itens.filter((item) => item.type !== 'alert_title'),
      nivel,
      linhas,
    ),
  }),
  table_open: montarTabela,
};

function paragrafosSimples(itens: Token[], linhas: string[]): BlocoDoTexto[] {
  return itens
    .filter((item) => item.nesting === 0 && item.type !== 'alert_title')
    .filter((item) => item.content || item.type === 'hr')
    .map((item) => ({
      tipo: 'paragrafo',
      trechos: [{ tipo: 'texto', texto: textoSimples(item, linhas) }],
    }));
}

function textoSimples(item: Token, linhas: string[]): string {
  return item.type === 'hr' ? (linhas[item.map?.[0] ?? -1] ?? item.markup) : item.content;
}

function converterBloco(
  itens: Token[],
  item: Token,
  nivel: number,
  linhas: string[],
): BlocoDoTexto[] {
  if (item.type === 'blockquote_open') return paragrafosSimples(itens, linhas);
  if (item.type === 'bullet_list_open' || item.type === 'ordered_list_open') {
    return nivel >= 4
      ? paragrafosSimples(itens, linhas)
      : [montarLista(itens, item, nivel, linhas)];
  }
  const montar = MONTADORES[item.type];
  return montar ? [montar(itens, item, nivel, linhas)] : paragrafosSimples(itens, linhas);
}

function blocoSimples(item: Token, linhas: string[]): BlocoDoTexto[] {
  if (item.type === 'hr')
    return [
      {
        tipo: 'paragrafo',
        trechos: [{ tipo: 'texto', texto: textoSimples(item, linhas) }],
      },
    ];
  return item.type === 'alert_title' ? [] : [{ tipo: 'naoAceito', texto: item.content }];
}

export function montarBlocos(itens: Token[], nivel = 0, linhas: string[] = []): BlocoDoTexto[] {
  const blocos: BlocoDoTexto[] = [];
  for (let i = 0; i < itens.length; i++) {
    const item = itens[i];
    if (item.nesting === 1) {
      const fim = fimDoBloco(itens, i);
      blocos.push(...converterBloco(itens.slice(i + 1, fim), item, nivel, linhas));
      i = fim;
    } else blocos.push(...blocoSimples(item, linhas));
  }
  return blocos;
}
