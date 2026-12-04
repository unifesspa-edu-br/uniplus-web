import type { Token } from 'markdown-it';
import type { AlinhamentoDeColuna, BlocoDoTexto, TrechoDoTexto } from './blocos-do-texto';
import { montarTrechos } from './montar-trechos';

const ALINHAMENTOS: Record<string, AlinhamentoDeColuna> = {
  'text-align:left': 'esquerda',
  'text-align:center': 'centro',
  'text-align:right': 'direita',
};

function linhasDaTabela(itens: Token[]): TrechoDoTexto[][][] {
  const linhas: TrechoDoTexto[][][] = [];
  for (const item of itens) {
    if (item.type === 'tr_open') linhas.push([]);
    if (item.type === 'inline') linhas.at(-1)?.push(montarTrechos(item.children ?? []));
  }
  return linhas;
}

export function montarTabela(itens: Token[]): BlocoDoTexto {
  const fimDoCabecalho = itens.findIndex((item) => item.type === 'thead_close');
  const cabecalho = linhasDaTabela(itens.slice(0, fimDoCabecalho))[0] ?? [];
  const linhas = linhasDaTabela(itens.slice(fimDoCabecalho + 1));
  const alinhamentos = itens
    .filter((item) => item.type === 'th_open')
    .map((item) => ALINHAMENTOS[String(item.attrGet('style'))] ?? null);
  return { tipo: 'tabela', cabecalho, alinhamentos, linhas };
}
