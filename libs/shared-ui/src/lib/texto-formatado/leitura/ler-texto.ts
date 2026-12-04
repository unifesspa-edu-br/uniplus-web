import type { BlocoDoTexto } from './blocos-do-texto';
import { criarLeitor } from './leitor-de-markdown';
import { montarBlocos } from './montar-blocos';
import { marcacaoNaoAceita, type AvisoDeMarcacao } from './marcacao-nao-aceita';
import { acrescentarHtml } from './avisos-de-html';
import { MENSAGENS_DE_RECUSA } from './mensagens-de-recusa';

const LIMITE_DE_ANINHAMENTO = 128;

function excedeLimiteDeAninhamento(texto: string): boolean {
  let anterior = '';
  let quantidade = 0;
  for (const caractere of texto) {
    quantidade = (caractere === '>' || caractere === '[') && caractere === anterior
      ? quantidade + 1 : 1;
    if ((caractere === '>' || caractere === '[') && quantidade > LIMITE_DE_ANINHAMENTO) return true;
    anterior = caractere;
  }
  return false;
}

export function lerTexto(texto: string): { blocos: BlocoDoTexto[]; avisos: AvisoDeMarcacao[] } {
  if (excedeLimiteDeAninhamento(texto)) {
    return {
      blocos: [{ tipo: 'paragrafo', trechos: [{ tipo: 'texto', texto }] }],
      avisos: [{ linha: 1, mensagem: MENSAGENS_DE_RECUSA.aninhamento }],
    };
  }
  const contexto = {};
  const itens = criarLeitor().parse(texto, contexto);
  const blocos = montarBlocos(itens, 0, texto.split(/\r?\n/));
  const itensComHtml = acrescentarHtml(itens, texto, criarLeitor(true), contexto);
  const avisos = marcacaoNaoAceita(itensComHtml).sort((a, b) => a.linha - b.linha);
  return { blocos, avisos };
}
