import type {
  FuncaoNaBancaCodigo,
  PedidoDeIntegrante,
  PedidoDeSubstituicao,
  TitularidadeNaBancaCodigo,
} from '@uniplus/shared-data/selecao';

import { instanteDoCampo } from '@uniplus/shared-utils';

/** O que a pessoa preenche ao incluir um integrante, como o formulário guarda. */
export interface DadosDoIntegrante {
  readonly titularidade: TitularidadeNaBancaCodigo | '';
  readonly funcao: FuncaoNaBancaCodigo | '';
  /** Data e hora no fuso institucional, como o campo de data e hora entrega. */
  readonly vigenteDe: string;
  readonly vigenteAte: string;
}

/** O pedido de inclusão. O fim da vigência em branco deixa a designação sem data de fim. */
export function pedidoDeIntegrante(
  pessoaDaPortariaId: string,
  dados: DadosDoIntegrante,
): PedidoDeIntegrante {
  return {
    pessoaDaPortariaId,
    titularidade: dados.titularidade === '' ? null : dados.titularidade,
    funcao: dados.funcao === '' ? null : dados.funcao,
    vigenteDe: instanteDoCampo(dados.vigenteDe),
    vigenteAte: dados.vigenteAte.trim() === '' ? null : instanteDoCampo(dados.vigenteAte),
  };
}

/** O que a pessoa preenche ao registrar a substituição de um titular. */
export interface DadosDaSubstituicao {
  readonly substituida: string;
  /** A designação que substitui ou, com `portariaId`, a pessoa da portaria. */
  readonly substituta: string;
  readonly portariaId?: string;
  /** Data e hora no fuso institucional, como o campo de data e hora entrega. */
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: string;
}

/**
 * O pedido de substituição, por uma designação da composição ou por uma pessoa da portaria. A API
 * recusa o pedido sem início ou fim, e o campo preenchido errado vai vazio para ela dizer qual é o
 * problema.
 */
export function pedidoDeSubstituicao(dados: DadosDaSubstituicao): PedidoDeSubstituicao {
  return {
    designacaoSubstituidaId: dados.substituida,
    designacaoSubstitutaId: dados.portariaId ? null : dados.substituta,
    ...(dados.portariaId ? { pessoaDaPortariaId: dados.substituta } : {}),
    inicio: instanteDoCampo(dados.inicio) ?? '',
    fim: instanteDoCampo(dados.fim) ?? '',
    motivo: dados.motivo.trim(),
  };
}
