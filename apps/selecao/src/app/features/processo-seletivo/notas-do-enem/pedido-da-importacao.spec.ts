import { describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import { conferirPedido, parteEscolhida, type EscolhasDoPedido } from './pedido-da-importacao';

const LEIAUTE = { leiauteCodigo: 'RETORNO_20', leiauteVersao: 'v1' };
const ARQUIVO = new File(['conteúdo sintético'], 'retorno.txt');
const ENVIO_EM_PARTES = envioAoInep({ partes: [parteDoEnvio(1), parteDoEnvio(2)] });
const ENVIO_DE_PARTE_UNICA = envioAoInep({ partes: [parteDoEnvio(1)] });

function escolhas(sobrescritas: Partial<EscolhasDoPedido> = {}): EscolhasDoPedido {
  return {
    envio: ENVIO_EM_PARTES,
    numeroDaParteEscolhida: '2',
    leiaute: LEIAUTE,
    arquivo: ARQUIVO,
    ...sobrescritas,
  };
}

describe('conferirPedido', () => {
  it('devolve o pedido com o envio em tela e a parte escolhida', () => {
    expect(conferirPedido(escolhas())).toEqual({
      pedido: {
        arquivo: ARQUIVO,
        leiaute: LEIAUTE,
        parte: { envioId: ENVIO_EM_PARTES.id, numeroDaParte: 2 },
      },
    });
  });

  it('com uma parte só, ela vale sem escolha', () => {
    const conferencia = conferirPedido(
      escolhas({ envio: ENVIO_DE_PARTE_UNICA, numeroDaParteEscolhida: '' }),
    );

    expect(conferencia).toEqual({
      pedido: {
        arquivo: ARQUIVO,
        leiaute: LEIAUTE,
        parte: { envioId: ENVIO_DE_PARTE_UNICA.id, numeroDaParte: 1 },
      },
    });
  });

  it('aponta tudo o que falta, de uma vez, na ordem da tela: parte, leiaute e arquivo', () => {
    const conferencia = conferirPedido(
      escolhas({ numeroDaParteEscolhida: '', leiaute: null, arquivo: null }),
    );

    expect(conferencia).toEqual({ faltou: ['parte', 'leiaute', 'arquivo'] });
  });

  it.each([
    ['a parte', { numeroDaParteEscolhida: '' }, ['parte']],
    ['o leiaute', { leiaute: null }, ['leiaute']],
    ['o arquivo', { arquivo: null }, ['arquivo']],
    ['a parte e o arquivo', { numeroDaParteEscolhida: '', arquivo: null }, ['parte', 'arquivo']],
    ['o leiaute e o arquivo', { leiaute: null, arquivo: null }, ['leiaute', 'arquivo']],
    ['a parte e o leiaute', { numeroDaParteEscolhida: '', leiaute: null }, ['parte', 'leiaute']],
  ] as const)('quando falta %s, aponta só o que falta', (_falta, sobrescritas, esperado) => {
    expect(conferirPedido(escolhas(sobrescritas))).toEqual({ faltou: esperado });
  });

  it('sem envio em tela, a parte falta ainda que o número esteja escolhido', () => {
    expect(conferirPedido(escolhas({ envio: null }))).toEqual({ faltou: ['parte'] });
  });

  it('a parte escolhida que o envio atual não tem conta como parte que falta', () => {
    expect(conferirPedido(escolhas({ numeroDaParteEscolhida: '5' }))).toEqual({
      faltou: ['parte'],
    });
  });
});

describe('parteEscolhida', () => {
  it('encontra pelo número a parte do envio com várias', () => {
    expect(parteEscolhida(ENVIO_EM_PARTES, '1')?.numero).toBe(1);
  });

  it('é nula sem envio', () => {
    expect(parteEscolhida(null, '1')).toBeNull();
  });
});
