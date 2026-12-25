import { describe, expect, it } from 'vitest';
import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';

import { pedidoDeIntegrante, pedidoDeSubstituicao } from './pedidos-da-composicao';

const DADOS = {
  titularidade: TitularidadeNaBancaCodigo.TITULAR,
  funcao: FuncaoNaBancaCodigo.PRESIDENCIA,
  vigenteDe: '2027-01-10T08:00',
  vigenteAte: '',
};

describe('pedidoDeIntegrante', () => {
  it('leva a pessoa da portaria, a titularidade e a função', () => {
    const pedido = pedidoDeIntegrante('pessoa-1', DADOS);

    expect(pedido.pessoaDaPortariaId).toBe('pessoa-1');
    expect(pedido.titularidade).toBe('TITULAR');
    expect(pedido.funcao).toBe('PRESIDENCIA');
  });

  it('lê as datas no fuso institucional, e o fim em branco fica sem data', () => {
    const pedido = pedidoDeIntegrante('pessoa-1', DADOS);

    expect(pedido.vigenteDe).toBe('2027-01-10T08:00:00-03:00');
    expect(pedido.vigenteAte).toBeNull();
  });

  it('leva o fim da vigência quando informado', () => {
    const pedido = pedidoDeIntegrante('pessoa-1', { ...DADOS, vigenteAte: '2027-06-30T18:30' });

    expect(pedido.vigenteAte).toBe('2027-06-30T18:30:00-03:00');
  });
});

describe('pedidoDeSubstituicao', () => {
  it('leva as duas designações, o período no fuso institucional e o motivo sem os espaços das pontas', () => {
    const pedido = pedidoDeSubstituicao({
      substituida: 'a',
      substituta: 'b',
      inicio: '2027-03-01T08:00',
      fim: '2027-03-15T18:00',
      motivo: ' Licença médica ',
    });

    expect(pedido).toEqual({
      designacaoSubstituidaId: 'a',
      designacaoSubstitutaId: 'b',
      inicio: '2027-03-01T08:00:00-03:00',
      fim: '2027-03-15T18:00:00-03:00',
      motivo: 'Licença médica',
    });
  });
});
