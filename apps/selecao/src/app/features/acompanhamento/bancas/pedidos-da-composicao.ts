import type {
  ContaEncontradaDto,
  FuncaoNaBancaCodigo,
  PedidoDeConfirmacaoDaComposicao,
  PedidoDeIntegrante,
  PedidoDeSubstituicao,
  TitularidadeNaBancaCodigo,
} from '@uniplus/shared-data/selecao';

import { instanteDoCampo } from '../../processo-seletivo/wizard/shared/fuso-institucional';

/** O que a pessoa preenche ao incluir um integrante, como o formulário guarda. */
export interface DadosDoIntegrante {
  readonly titularidade: TitularidadeNaBancaCodigo | '';
  readonly funcao: FuncaoNaBancaCodigo | '';
  /** Data e hora no fuso institucional, como o campo de data e hora entrega. */
  readonly vigenteDe: string;
  readonly vigenteAte: string;
}

/**
 * O pedido de inclusão. A conta é indicada pelo emissor do acesso de quem designa, que é o único
 * do ambiente (ADR-0193), e pelo identificador e o nome da conta que a consulta pelo CPF achou. O
 * fim da vigência em branco deixa a designação sem data de fim.
 */
export function pedidoDeIntegrante(
  emissor: string,
  conta: ContaEncontradaDto,
  dados: DadosDoIntegrante,
): PedidoDeIntegrante {
  return {
    emissor,
    contaId: conta.contaId,
    nome: conta.nomeParaExibicao,
    titularidade: dados.titularidade === '' ? null : dados.titularidade,
    funcao: dados.funcao === '' ? null : dados.funcao,
    vigenteDe: instanteDoCampo(dados.vigenteDe),
    vigenteAte: dados.vigenteAte.trim() === '' ? null : instanteDoCampo(dados.vigenteAte),
  };
}

export function pedidoDeConfirmacao(numeroDaPortaria: string): PedidoDeConfirmacaoDaComposicao {
  return { numeroDaPortaria: numeroDaPortaria.trim() };
}

/** O que a pessoa preenche ao registrar a substituição da presidência. */
export interface DadosDaSubstituicao {
  readonly substituida: string;
  readonly substituta: string;
  /** Data e hora no fuso institucional, como o campo de data e hora entrega. */
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: string;
}

/**
 * O pedido de substituição por uma designação que já existe na composição. A API recusa o pedido
 * sem início ou fim, e o campo preenchido errado vira `null` para ela dizer qual é o problema.
 */
export function pedidoDeSubstituicao(dados: DadosDaSubstituicao): PedidoDeSubstituicao {
  return {
    designacaoSubstituidaId: dados.substituida,
    designacaoSubstitutaId: dados.substituta,
    inicio: instanteDoCampo(dados.inicio) ?? '',
    fim: instanteDoCampo(dados.fim) ?? '',
    motivo: dados.motivo.trim(),
  };
}
