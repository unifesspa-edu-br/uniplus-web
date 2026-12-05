import {
  comparaComLista,
  ofertaComCitacoes,
  type DadoEscolhivel,
  valorEscalarDe,
  valoresDeListaDe,
} from '@uniplus/shared-inscricao/formulario';
import { DADO_MODALIDADE } from './exigencias/exigencias-documentais';
import type { DadoComFase } from './producao-dos-dados';
import type { OfertaDoGatilho } from './gatilho-de-exigencia';

export function dadosComValoresCitados(
  dados: readonly DadoComFase[],
  citaveis: readonly DadoComFase[],
  oferta: OfertaDoGatilho,
): readonly DadoEscolhivel[] {
  return ofertaComCitacoes(
    dados,
    new Set(citaveis.map((dado) => dado.codigo)),
    citacoesDaOferta(oferta),
    opcoesDaOferta(oferta),
  );
}

function opcoesDaOferta(oferta: OfertaDoGatilho) {
  return { dominios: oferta.dominiosDinamicos, omitidos: [DADO_MODALIDADE], comMunicipios: false };
}

function citacoesDaOferta(oferta: OfertaDoGatilho) {
  return [
    ...(oferta.citados ?? []).map((dado) => ({ dado, valores: [] })),
    ...(oferta.condicoes ?? []).map((condicao) => ({
      dado: condicao.dado,
      valores: comparaComLista(condicao.operador)
        ? valoresDeListaDe(condicao)
        : [valorEscalarDe(condicao)],
    })),
  ];
}
