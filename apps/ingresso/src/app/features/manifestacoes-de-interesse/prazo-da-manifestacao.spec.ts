import { describe, expect, it } from 'vitest';
import { pedidoDoPrazo, preenchimentoDoPrazo } from './prazo-da-manifestacao';

/** Na hora de Belém: 10/02/2027 08:00 a 12/02/2027 18:00. */
const RECEBIDO = {
  inicio: '2027-02-10T11:00:00.123456+00:00',
  fim: '2027-02-12T21:00:59.999999+00:00',
};
const PREENCHIDO = preenchimentoDoPrazo(RECEBIDO);

describe('prazo da manifestação', () => {
  it('mostra os campos até o minuto, na hora de Belém', () => {
    expect(PREENCHIDO.campos).toEqual({ inicio: '2027-02-10T08:00', fim: '2027-02-12T18:00' });
  });

  it('reenvia o início não alterado como a API o mandou, com os microssegundos', () => {
    const pedido = pedidoDoPrazo({ ...PREENCHIDO.campos, fim: '2027-02-15T18:00' }, PREENCHIDO);

    expect(pedido.inicio).toBe(RECEBIDO.inicio);
    expect(pedido.fim).toBe('2027-02-15T18:00:59-03:00');
  });

  it('reenvia o fim não alterado como a API o mandou', () => {
    const pedido = pedidoDoPrazo({ ...PREENCHIDO.campos, inicio: '2027-02-09T08:00' }, PREENCHIDO);

    expect(pedido).toEqual({ inicio: '2027-02-09T08:00:00-03:00', fim: RECEBIDO.fim });
  });

  it('no primeiro registro, o fim vale até o último segundo do minuto', () => {
    const pedido = pedidoDoPrazo({ inicio: '2027-02-10T08:00', fim: '2027-02-12T23:59' }, null);

    expect(pedido).toEqual({
      inicio: '2027-02-10T08:00:00-03:00',
      fim: '2027-02-12T23:59:59-03:00',
    });
  });

  it('com início e fim no mesmo minuto, envia o fim no primeiro segundo', () => {
    const pedido = pedidoDoPrazo({ inicio: '2027-02-10T08:00', fim: '2027-02-10T08:00' }, null);

    expect(pedido.fim).toBe(pedido.inicio);
  });

  it('com o fim levado ao minuto do início mantido, envia o primeiro segundo', () => {
    const pedido = pedidoDoPrazo({ ...PREENCHIDO.campos, fim: '2027-02-10T08:00' }, PREENCHIDO);

    expect(pedido).toEqual({ inicio: RECEBIDO.inicio, fim: '2027-02-10T08:00:00-03:00' });
  });

  it('envia o primeiro segundo quando o início muda para o minuto do fim', () => {
    const pedido = pedidoDoPrazo(
      { ...PREENCHIDO.campos, inicio: PREENCHIDO.campos.fim },
      PREENCHIDO,
    );

    expect(pedido.fim).toBe(pedido.inicio);
  });
});
