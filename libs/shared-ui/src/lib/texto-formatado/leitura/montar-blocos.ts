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

function montarLista(itens: Token[], abertura: Token, nivel: number): BlocoDoTexto {
  const itensDaLista: BlocoDoTexto[][] = [];
  for (let i = 0; i < itens.length; i++) {
    if (itens[i].type !== 'list_item_open') continue;
    const fim = fimDoBloco(itens, i);
    itensDaLista.push(montarBlocos(itens.slice(i + 1, fim), nivel + 1));
    i = fim;
  }
  return {
    tipo: 'lista',
    numerada: abertura.type === 'ordered_list_open',
    inicio: Number(abertura.attrGet('start') ?? 1),
    itens: itensDaLista,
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

const MONTADORES: Record<string, (itens: Token[], abertura: Token) => BlocoDoTexto> = {
  paragraph_open: montarParagrafo,
  heading_open: montarParagrafo,
  alert_open: (itens, abertura) => ({
    tipo: 'destaque',
    destaque: abertura.markup as TipoDeDestaque,
    blocos: montarBlocos(itens.filter((item) => item.type !== 'alert_title')),
  }),
  table_open: montarTabela,
};

function paragrafosSimples(itens: Token[]): BlocoDoTexto[] {
  return itens
    .filter((item) => item.type === 'inline')
    .map((item) => ({
      tipo: 'paragrafo',
      trechos: [{ tipo: 'texto', texto: item.content }],
    }));
}

function converterBloco(itens: Token[], item: Token, nivel: number): BlocoDoTexto[] {
  if (item.type === 'blockquote_open') return paragrafosSimples(itens);
  if (item.type === 'bullet_list_open' || item.type === 'ordered_list_open') {
    return nivel >= 4 ? paragrafosSimples(itens) : [montarLista(itens, item, nivel)];
  }
  const montar = MONTADORES[item.type];
  return montar ? [montar(itens, item)] : [];
}

function blocoSimples(item: Token, linhas: string[]): BlocoDoTexto[] {
  if (item.type === 'hr')
    return [
      {
        tipo: 'paragrafo',
        trechos: [{ tipo: 'texto', texto: linhas[item.map?.[0] ?? -1] ?? item.markup }],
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
      blocos.push(...converterBloco(itens.slice(i + 1, fim), item, nivel));
      i = fim;
    } else blocos.push(...blocoSimples(item, linhas));
  }
  return blocos;
}
