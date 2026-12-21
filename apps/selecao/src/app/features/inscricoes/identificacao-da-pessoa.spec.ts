import { describe, expect, it } from 'vitest';
import { identificacaoDaPessoa, identificacaoNaLista } from './identificacao-da-pessoa';

describe.each([
  [identificacaoDaPessoa, 'Sem permissão para ver o nome e o CPF'],
  [identificacaoNaLista, 'Nome e CPF não informados'],
])('identificação', (identificar, aviso) => {
  it.each([
    ['Pessoa Candidata de Teste', '***.456.789-**', 'Pessoa Candidata de Teste', '***.456.789-**'],
    [null, '***.456.789-**', 'Nome não informado', '***.456.789-**'],
    ['Pessoa Candidata de Teste', null, 'Pessoa Candidata de Teste', null],
    [
      '  Pessoa Candidata de Teste ',
      '  ***.456.789-** ',
      '  Pessoa Candidata de Teste ',
      '  ***.456.789-** ',
    ],
  ])('preserva os valores presentes', (nome, cpf, nomeEsperado, cpfEsperado) => {
    expect(identificar(nome, cpf)).toEqual({ nome: nomeEsperado, cpf: cpfEsperado, aviso: null });
  });
  it.each([null, undefined, '', '   '])('trata %s como ausente', (ausente) => {
    expect(identificar(ausente, ausente)).toEqual({ nome: null, cpf: null, aviso });
    expect(identificar(ausente, 'cpf').nome).toBe('Nome não informado');
    expect(identificar('nome', ausente).cpf).toBeNull();
  });
});
