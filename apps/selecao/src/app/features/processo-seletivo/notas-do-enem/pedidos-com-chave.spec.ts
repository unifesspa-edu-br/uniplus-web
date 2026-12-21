import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import { PedidosComChave } from './pedidos-com-chave';

const falha = (status: number, code: string) =>
  errorResult(mockProblemDetails({ type: 'about:blank', title: 'Recusado.', status, code }));

describe('PedidosComChave', () => {
  it('usa a mesma chave para o mesmo pedido', () => {
    const pedidos = new PedidosComChave();
    expect(pedidos.chaveDe('pedido')).toBe(pedidos.chaveDe('pedido'));
  });

  it('recusa iniciar um pedido em andamento', () => {
    const pedidos = new PedidosComChave();
    expect(pedidos.iniciar('pedido')).toBe(true);
    expect(pedidos.iniciar('pedido')).toBe(false);
    expect(pedidos.emAndamento('pedido')).toBe(true);
  });

  it('libera e esquece a chave após sucesso', () => {
    const pedidos = new PedidosComChave();
    const chave = pedidos.chaveDe('pedido');
    pedidos.iniciar('pedido');
    pedidos.concluir('pedido', apiOk(null, 200, new HttpHeaders()));
    expect(pedidos.emAndamento('pedido')).toBe(false);
    expect(pedidos.chaveDe('pedido')).not.toBe(chave);
  });

  it('mantém a chave e o corpo após falha incerta', () => {
    const pedidos = new PedidosComChave();
    const chave = pedidos.chaveDe('pedido');
    const usada = chave.contexto().get(IDEMPOTENCY_KEY_TOKEN);
    const corpo = { valor: 1 };
    pedidos.iniciar('pedido');
    pedidos.concluir('pedido', falha(500, 'uniplus.internal'), corpo);
    corpo.valor = 2;
    expect(pedidos.emAndamento('pedido')).toBe(false);
    expect(pedidos.chaveDe('pedido')).toBe(chave);
    expect(chave.contexto().get(IDEMPOTENCY_KEY_TOKEN)).toBe(usada);
    expect(chave.corpoPendente).toEqual({ valor: 1 });
  });

  it('descarta a chave após falha conclusiva', () => {
    const pedidos = new PedidosComChave();
    const chave = pedidos.chaveDe('pedido');
    pedidos.iniciar('pedido');
    pedidos.concluir('pedido', falha(503, 'uniplus.concorrencia.espera_esgotada'));
    expect(pedidos.emAndamento('pedido')).toBe(false);
    expect(pedidos.chaveDe('pedido')).not.toBe(chave);
  });

  it('usa chaves diferentes para pedidos diferentes', () => {
    const pedidos = new PedidosComChave();
    expect(pedidos.chaveDe('primeiro').contexto().get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      pedidos.chaveDe('segundo').contexto().get(IDEMPOTENCY_KEY_TOKEN),
    );
  });
});
