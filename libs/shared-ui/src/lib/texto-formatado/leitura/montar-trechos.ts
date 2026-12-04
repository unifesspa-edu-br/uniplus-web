import type { Token } from 'markdown-it';
import type { TrechoDoTexto } from './blocos-do-texto';
import { enderecoPermitido } from './endereco-permitido';

function textoSimples(itens: Token[]): string {
  return itens
    .map((item) => {
      if (item.type === 'softbreak' || item.type === 'hardbreak') return ' ';
      return item.children ? textoSimples(item.children) : item.content;
    })
    .join('');
}

function fimDoTrecho(itens: Token[], inicio: number): number {
  let profundidade = 1;
  let fim = inicio + 1;
  while (fim < itens.length && profundidade > 0) {
    profundidade += itens[fim].nesting;
    fim++;
  }
  return fim - 1;
}

export function montarTrechos(itens: Token[]): TrechoDoTexto[] {
  const saida: TrechoDoTexto[] = [];
  for (let i = 0; i < itens.length; i++) {
    const item = itens[i];
    if (item.type === 'text' && !item.content) continue;
    if (item.nesting === 1) {
      const fim = fimDoTrecho(itens, i);
      saida.push(montarTrechoComConteudo(item, itens.slice(i + 1, fim)));
      i = fim;
    } else saida.push(montarTrechoSemConteudo(item));
  }
  return saida;
}

function montarTrechoSemConteudo(item: Token): TrechoDoTexto {
  if (item.type === 'softbreak') return { tipo: 'texto', texto: ' ' };
  if (item.type === 'hardbreak') return { tipo: 'quebraDeLinha' };
  return montarTrechoSimples(item);
}

function montarTrechoComConteudo(item: Token, conteudo: Token[]): TrechoDoTexto {
  const trechos = montarTrechos(conteudo);
  if (item.type === 'em_open') return { tipo: 'enfase', trechos };
  if (item.type === 'strong_open') return { tipo: 'enfaseForte', trechos };
  const endereco = String(item.attrGet('href') ?? '');
  if (item.type === 'link_open' && enderecoPermitido(endereco))
    return { tipo: 'link', endereco, trechos };
  const texto = textoSimples(conteudo);
  return { tipo: 'naoAceito', texto: item.type === 'link_open' ? `${texto} ${endereco}` : texto };
}

function montarTrechoSimples(item: Token): TrechoDoTexto {
  if (item.type === 'text') return { tipo: 'texto', texto: item.content };
  if (item.type === 'image') {
    return { tipo: 'naoAceito', texto: `${item.content} ${item.attrGet('src') ?? ''}`.trim() };
  }
  return { tipo: 'naoAceito', texto: item.content };
}
