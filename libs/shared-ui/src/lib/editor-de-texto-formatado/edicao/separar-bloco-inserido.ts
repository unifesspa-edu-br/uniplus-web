import type { EstadoDeEdicao } from './aplicar-comando';

export function separarBlocoInserido(estado: EstadoDeEdicao, inicio: number, fim: number) {
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const antes = estado.texto.slice(0, inicio);
  const depois = estado.texto.slice(fim);
  const esquerda =
    !antes || /(?:^|\n)[^\S\r\n]*\r?\n$/.test(antes)
      ? ''
      : quebra.repeat(antes.endsWith('\n') ? 1 : 2);
  const direita =
    !depois || /^\r?\n[^\S\r\n]*(?:\r?\n|$)/.test(depois)
      ? ''
      : quebra.repeat(/^\r?\n/.test(depois) ? 1 : 2);
  const texto = antes + esquerda + estado.texto.slice(inicio, fim) + direita + depois;
  return { texto, inicio: estado.inicio + esquerda.length, fim: estado.fim + esquerda.length };
}
