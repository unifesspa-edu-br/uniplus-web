import { describe, expect, it } from 'vitest';
import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';

import {
  pedidoDeConfirmacao,
  pedidoDeIntegrante,
  pedidoDeSubstituicao,
} from './pedidos-da-composicao';

const EMISSOR = 'http://localhost:8080/realms/unifesspa';

const CONTA = {
  contaId: '6f1c2a7e-0000-4000-8000-000000000001',
  nomeParaExibicao: 'Fernanda Teste',
  cpf: '52998224725',
};

const DADOS = {
  titularidade: TitularidadeNaBancaCodigo.TITULAR,
  funcao: FuncaoNaBancaCodigo.PRESIDENCIA,
  vigenteDe: '2027-01-10T08:00',
  vigenteAte: '',
};

describe('pedidoDeIntegrante', () => {
  it('leva o emissor do acesso e o identificador e o nome da conta encontrada', () => {
    const pedido = pedidoDeIntegrante(EMISSOR, CONTA, DADOS);

    expect(pedido.emissor).toBe(EMISSOR);
    expect(pedido.contaId).toBe(CONTA.contaId);
    expect(pedido.nome).toBe('Fernanda Teste');
    expect(pedido.titularidade).toBe('TITULAR');
    expect(pedido.funcao).toBe('PRESIDENCIA');
  });

  it('lê as datas no fuso institucional, e o fim em branco fica sem data', () => {
    const pedido = pedidoDeIntegrante(EMISSOR, CONTA, DADOS);

    expect(pedido.vigenteDe).toBe('2027-01-10T08:00:00-03:00');
    expect(pedido.vigenteAte).toBeNull();
  });

  it('leva o fim da vigência quando informado', () => {
    const pedido = pedidoDeIntegrante(EMISSOR, CONTA, { ...DADOS, vigenteAte: '2027-06-30T18:30' });

    expect(pedido.vigenteAte).toBe('2027-06-30T18:30:00-03:00');
  });
});

describe('pedidoDeIntegrante sem o CPF', () => {
  it('não leva o CPF da conta no pedido de inclusão', () => {
    const pedido = pedidoDeIntegrante(EMISSOR, CONTA, DADOS);

    expect(JSON.stringify(pedido)).not.toContain(CONTA.cpf);
  });
});

describe('pedidoDeConfirmacao', () => {
  it('leva o número da portaria sem os espaços das pontas', () => {
    expect(pedidoDeConfirmacao(' Portaria 12/2027 ')).toEqual({
      numeroDaPortaria: 'Portaria 12/2027',
    });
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
