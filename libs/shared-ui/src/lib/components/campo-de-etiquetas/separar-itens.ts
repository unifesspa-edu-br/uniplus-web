import { contarCaracteres, normalizarParaBusca } from '@uniplus/shared-utils';

export const SEPARADOR = ';';

export interface ItensSeparados {
  readonly aceitos: readonly string[];
  readonly recusados: readonly string[];
  readonly recusas: readonly string[];
}

/**
 * Só o que acabou de entrar separa: o que já estava no campo pode ser texto recusado em correção.
 * Colado ou arrastado, o evento `input` não informa o conteúdo em todo navegador, e ele vem dos
 * eventos `paste` e `drop`.
 */
export function inseriuSeparador(evento: InputEvent, colado: string): boolean {
  const veioDeFora =
    evento.inputType === 'insertFromPaste' || evento.inputType === 'insertFromDrop';
  return (veioDeFora ? colado : (evento.data ?? '')).includes(SEPARADOR);
}

/** Quebra entre dois trechos; a das pontas some com os espaços de cada item. */
export function temVariasLinhas(texto: string): boolean {
  return /[\r\n]/.test(texto.trim());
}

export function linhasComoItens(texto: string): string {
  return texto.replace(/\r\n?|\n/g, SEPARADOR);
}

export function separarItens(
  texto: string,
  jaIncluidos: readonly string[],
  maximoPorItem: number,
): ItensSeparados {
  const aceitos: string[] = [];
  const recusados: string[] = [];
  const recusas: string[] = [];
  for (const item of itensEscritos(texto)) {
    const recusa = motivoDaRecusa(item, [...jaIncluidos, ...aceitos], maximoPorItem);
    (recusa === null ? aceitos : recusados).push(item);
    if (recusa !== null) recusas.push(recusa);
  }
  return { aceitos, recusados, recusas };
}

function itensEscritos(texto: string): readonly string[] {
  return texto
    .split(SEPARADOR)
    .map(semInvisiveis)
    .filter((parte) => parte !== '');
}

/** O que vem colado de um PDF traz caracteres que não se veem; a tabulação vale um espaço. */
function semInvisiveis(parte: string): string {
  return parte
    .replace(/\t/g, ' ')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
    .normalize('NFC')
    .trim();
}

function motivoDaRecusa(
  item: string,
  incluidos: readonly string[],
  maximoPorItem: number,
): string | null {
  const tamanho = contarCaracteres(item);
  if (tamanho > maximoPorItem) {
    return `«${item}» tem ${tamanho} caracteres. Encurte para até ${maximoPorItem}.`;
  }
  return repete(item, incluidos) ? `«${item}» já está na lista. Apague a repetição.` : null;
}

/** «9.39.1 a)» e «9.39.1 A)» são o mesmo item, com ou sem acento; «3.8» e «3.8.» não são. */
function repete(item: string, incluidos: readonly string[]): boolean {
  const forma = normalizarParaBusca(item);
  return incluidos.some((outro) => normalizarParaBusca(outro) === forma);
}
