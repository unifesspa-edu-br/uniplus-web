import type { DadoCandidatoView, DadoDoCatalogoDto } from './dados-candidato.api';

/** O dado do catálogo com os operadores que a condição admite sobre ele, na ordem de oferta. */
export type DadoCandidatoComOperadores = DadoCandidatoView &
  Pick<DadoDoCatalogoDto, 'operadoresAdmitidos'>;

/** Desfaz o envelope da leitura pública do catálogo: os operadores passam a fazer parte do dado. */
export function dadoComOperadores({
  dado,
  operadoresAdmitidos,
}: DadoDoCatalogoDto): DadoCandidatoComOperadores {
  return { ...dado, operadoresAdmitidos };
}

/** O catálogo como os editores de formulário o leem: o escopo do dado é o código. */
export function comEscopoPeloCodigo<T extends { readonly escopo?: { readonly codigo: string } }>(
  dados: readonly T[],
): readonly (Omit<T, 'escopo'> & { readonly escopo: string })[] {
  return dados.map((dado) => ({ ...dado, escopo: dado.escopo?.codigo ?? '' }));
}
