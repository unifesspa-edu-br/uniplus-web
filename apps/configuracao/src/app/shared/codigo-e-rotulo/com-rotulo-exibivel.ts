import { nullIfBlank } from '../formulario';

/** Item de vocabulário identificado por código, com o rótulo que a tela mostra. */
export interface CodigoERotulo {
  readonly codigo: string;
  readonly rotulo: string;
}

type CodigoERotuloDaApi = { readonly codigo?: string | null; readonly rotulo?: string | null };

/**
 * O item com um rótulo que se pode mostrar: sem rótulo (ausente, vazio ou só espaços), o
 * código ainda identifica o item para o operador; sem nenhum dos dois, o rótulo fica
 * vazio, e cabe à tela mostrar o traço de "não informado".
 */
export function comRotuloExibivel<T extends CodigoERotuloDaApi>(item: T): T & CodigoERotulo {
  const codigo = item.codigo ?? '';
  const rotulo = nullIfBlank(item.rotulo) ?? codigo;
  return { ...item, codigo, rotulo };
}

/** Item com código que se pode gravar: o código vai como veio, e a API recusa o que não vale. */
export function temCodigoUtilizavel(item: CodigoERotuloDaApi): boolean {
  return nullIfBlank(item.codigo) !== null;
}

/** O que a tela mostra de um item de vocabulário: o rótulo, ou o código, ou o traço de
 *  "não informado" — só para exibição, nunca para opção selecionável ou payload. */
export function textoExibivel(item: CodigoERotuloDaApi | null | undefined): string {
  return nullIfBlank(item?.rotulo) ?? nullIfBlank(item?.codigo) ?? '—';
}
