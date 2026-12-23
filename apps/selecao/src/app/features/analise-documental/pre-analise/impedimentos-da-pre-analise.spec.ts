import type {
  ImpedimentoDaPreAnaliseDto,
  PreAnaliseDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  motivosGeraisDoPedido,
  motivosParaNaoConcluir,
  pedidoEncerrado,
} from './impedimentos-da-pre-analise';

/** A API pode mandar como nulo o campo que o impedimento não traz. */
const COM_NULOS = {
  formularioCodigo: null,
  exigenciaId: null,
  dadoCodigo: null,
  ocorrenciaId: null,
  chave: null,
} as unknown as ImpedimentoDaPreAnaliseDto;

function preAnalise(codigo: string): PreAnaliseDoCadastroDto {
  const impedimento = { ...COM_NULOS, codigo, mensagem: 'Motivo do cadastro inteiro.' };
  return {
    formularios: [],
    temReenvioParaRever: false,
    podeRegistrarPedido: false,
    impedimentosDoPedido: [impedimento],
    podeConcluir: false,
    impedimentosDaConclusao: [impedimento],
    podeReabrir: false,
    impedimentosDaReabertura: [],
  };
}

describe('impedimentos com os campos vazios como nulo', () => {
  it('valem para o cadastro inteiro, no pedido e na conclusão', () => {
    const pre = preAnalise('pre_analise.outro_motivo');

    expect(motivosGeraisDoPedido(pre)).toEqual(['Motivo do cadastro inteiro.']);
    expect(motivosParaNaoConcluir(pre)).toEqual(['Motivo do cadastro inteiro.']);
  });

  it('o de prazo encerrado vale para qualquer ponto', () => {
    const ponto = { titulo: 'Documento', formularioCodigo: 'f', exigenciaId: 'e', pedidos: [] };

    expect(pedidoEncerrado(preAnalise('uniplus.selecao.pre_analise.prazo_encerrado'), ponto)).toBe(
      true,
    );
  });
});
