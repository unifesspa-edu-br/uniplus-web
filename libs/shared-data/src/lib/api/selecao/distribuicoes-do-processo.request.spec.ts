import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { distribuicoesDoProcessoRequest } from './distribuicoes-do-processo.request';

describe('distribuicoesDoProcessoRequest', () => {
  it('usa a rota codificada e o tipo de conteúdo das distribuições', () => {
    const pedido = distribuicoesDoProcessoRequest('http://localhost:5000', 'p /1');
    expect(pedido.url).toBe(
      'http://localhost:5000/api/selecao/processos-seletivos/p%20%2F1/distribuicoes',
    );
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'distribuicoes-do-processo',
      version: 1,
    });
  });
});
