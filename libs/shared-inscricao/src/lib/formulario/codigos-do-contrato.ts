import type { CodigoComRotulo } from '@uniplus/shared-ui/components';
import type {
  FormatoTextoCodigo,
  TipoDeCampoCodigo,
  TipoRestricaoValorCodigo,
} from '@uniplus/shared-data/configuracao';

/**
 * Os códigos do contrato como texto: a biblioteca não conhece o enum gerado, só a forma que ele
 * tem. Um código novo ou renomeado na API quebra a compilação dos mapas que o enumeram.
 */
export type CodigoDoTipoDeRestricao = `${TipoRestricaoValorCodigo}`;
export type CodigoDoTipoDeCampo = `${TipoDeCampoCodigo}`;
export type CodigoDoFormato = `${FormatoTextoCodigo}`;
export const FORMATO_CEP = 'CEP' satisfies CodigoDoFormato;
export const FORMATO_CPF = 'CPF' satisfies CodigoDoFormato;
export const FORMATO_EMAIL = 'EMAIL' satisfies CodigoDoFormato;
export const FORMATO_TELEFONE = 'TELEFONE' satisfies CodigoDoFormato;

/** O valor do mapa para o código que veio do contrato como texto; `undefined` quando o mapa não o conhece. */
export function valorPeloCodigo<V>(
  mapa: Readonly<Record<string, V>>,
  codigo: string | null | undefined,
): V | undefined {
  return codigo !== null && codigo !== undefined && Object.hasOwn(mapa, codigo)
    ? mapa[codigo]
    : undefined;
}

/** Um valor de enum como a resposta da API o traz, par de código e rótulo: o formulário lê só o código. */
export type CodigoDaResposta<C extends string = string> = Pick<CodigoComRotulo<C>, 'codigo'>;

/**
 * O valor de enum no ponto em que o contrato gerado ainda o traz como texto e a API já o devolve
 * como par: o formulário aceita os dois e guarda só o código.
 */
export type ValorDaResposta<C extends string = string> = C | CodigoDaResposta<C>;

/** O código do valor, venha ele como texto ou como par de código e rótulo. */
export function codigoDaResposta<C extends string>(valor: ValorDaResposta<C>): C {
  return typeof valor === 'string' ? valor : valor.codigo;
}

/** Como `codigoDaResposta`, para o valor que a API pode deixar de informar. */
export function codigoDaRespostaOuNulo<C extends string>(
  valor: ValorDaResposta<C> | null | undefined,
): C | null {
  return valor == null ? null : codigoDaResposta(valor);
}
