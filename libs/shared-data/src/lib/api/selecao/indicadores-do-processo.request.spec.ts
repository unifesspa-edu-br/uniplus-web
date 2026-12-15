import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { indicadoresDoProcessoRequest } from './indicadores-do-processo.request';

describe('indicadoresDoProcessoRequest', () => {
  it('usa a rota codificada e o tipo de conteúdo dos indicadores', () => {
    const pedido = indicadoresDoProcessoRequest('http://localhost:5000', 'p /1');
    expect(pedido.url).toBe(
      'http://localhost:5000/api/selecao/processos-seletivos/p%20%2F1/indicadores',
    );
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'indicadores-do-processo',
      version: 1,
    });
  });
});
