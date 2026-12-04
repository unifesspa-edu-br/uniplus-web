import type { Token } from 'markdown-it';
import type { BlocoDoTexto } from './blocos-do-texto';
import { criarLeitor } from './leitor-de-markdown';
import { montarBlocos } from './montar-blocos';
import { marcacaoNaoAceita, type AvisoDeMarcacao } from './marcacao-nao-aceita';
import { acrescentarHtml } from './avisos-de-html';
import { MENSAGENS_DE_RECUSA } from './mensagens-de-recusa';

const LIMITE_DE_ANINHAMENTO = 128;
const BLOCOS_ANINHAVEIS = new Set([
  'blockquote',
  'alert',
  'bullet_list',
  'ordered_list',
  'list_item',
]);

function profundidadeDeBlocos(itens: Token[]): number {
  let profundidade = 0;
  let maxima = 0;
  for (const item of itens) {
    if (!BLOCOS_ANINHAVEIS.has(item.type.slice(0, item.type.lastIndexOf('_')))) continue;
    profundidade += item.nesting;
    maxima = Math.max(maxima, profundidade);
  }
  return maxima;
}

export function lerTexto(texto: string): { blocos: BlocoDoTexto[]; avisos: AvisoDeMarcacao[] } {
  const contexto = {};
  const itens = criarLeitor().parse(texto, contexto);
  if (profundidadeDeBlocos(itens) >= LIMITE_DE_ANINHAMENTO) {
    return {
      blocos: [{ tipo: 'paragrafo', trechos: [{ tipo: 'texto', texto }] }],
      avisos: [{ linha: 1, mensagem: MENSAGENS_DE_RECUSA.aninhamento }],
    };
  }
  const blocos = montarBlocos(itens, 0, texto.split(/\r?\n/));
  const itensComHtml = acrescentarHtml(itens, texto, criarLeitor(true), contexto);
  const avisos = marcacaoNaoAceita(itensComHtml).sort((a, b) => a.linha - b.linha);
  return { blocos, avisos };
}
