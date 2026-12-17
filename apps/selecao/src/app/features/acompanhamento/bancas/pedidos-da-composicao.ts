import type {
  FuncaoNaBancaCodigo,
  PedidoDeConfirmacaoDaComposicao,
  PedidoDeIntegrante,
  TitularidadeNaBancaCodigo,
} from '@uniplus/shared-data/selecao';

import { instanteDoCampo } from '../../processo-seletivo/wizard/shared/fuso-institucional';

/** O que a pessoa preenche ao incluir um integrante, como o formulário guarda. */
export interface DadosDoIntegrante {
  readonly contaId: string;
  readonly nome: string;
  readonly titularidade: TitularidadeNaBancaCodigo | '';
  readonly funcao: FuncaoNaBancaCodigo | '';
  /** Data e hora no fuso institucional, como o campo de data e hora entrega. */
  readonly vigenteDe: string;
  readonly vigenteAte: string;
}

/**
 * O pedido de inclusão. A conta é indicada pelo emissor do acesso de quem designa, que é o único
 * do ambiente (ADR-0193), e pelo identificador que a pessoa digitou. O fim da vigência em branco
 * deixa a designação sem data de fim.
 */
export function pedidoDeIntegrante(emissor: string, dados: DadosDoIntegrante): PedidoDeIntegrante {
  return {
    emissor,
    contaId: dados.contaId.trim(),
    nome: dados.nome.trim(),
    titularidade: dados.titularidade === '' ? null : dados.titularidade,
    funcao: dados.funcao === '' ? null : dados.funcao,
    vigenteDe: instanteDoCampo(dados.vigenteDe),
    vigenteAte: dados.vigenteAte.trim() === '' ? null : instanteDoCampo(dados.vigenteAte),
  };
}

export function pedidoDeConfirmacao(numeroDaPortaria: string): PedidoDeConfirmacaoDaComposicao {
  return { numeroDaPortaria: numeroDaPortaria.trim() };
}
