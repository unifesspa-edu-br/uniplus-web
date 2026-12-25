import { describe, expect, it } from 'vitest';

import {
  camposDeDivulgacaoRequest,
  conferenciaDoResultadoPreliminarRequest,
  pessoasDoResultadoPreliminarRequest,
  resultadosPreliminaresRequest,
} from './resultado-preliminar.request';

const CHAMADA = { processoId: 'p 1', faseId: 'fase', chamadaId: 'chamada', produtoId: 'produto' };
const RESULTADO =
  'http://api/api/selecao/processos-seletivos/p%201/fases/fase/chamadas/chamada/produtos/produto/resultado-preliminar';

describe('pedidos do resultado preliminar', () => {
  it('lista os resultados do processo', () => {
    expect(resultadosPreliminaresRequest('http://api', 'p1').url).toBe(
      'http://api/api/selecao/processos-seletivos/p1/resultados-preliminares',
    );
  });

  it('pede os nomes dos dados divulgáveis', () => {
    expect(camposDeDivulgacaoRequest('http://api').url).toBe(
      'http://api/api/selecao/campos-divulgacao',
    );
  });

  it('confere a chamada no resultado escolhido', () => {
    expect(conferenciaDoResultadoPreliminarRequest('http://api', CHAMADA).url).toBe(RESULTADO);
  });

  it('pede as pessoas com o tamanho da primeira página e sem total', () => {
    const pedido = pessoasDoResultadoPreliminarRequest('http://api', CHAMADA, { limit: 50 });

    expect(pedido.url).toBe(`${RESULTADO}/pessoas`);
    expect(String(pedido.params)).toBe('limit=50');
  });

  it('segue o cursor sem repetir o tamanho', () => {
    const pedido = pessoasDoResultadoPreliminarRequest('http://api', CHAMADA, {
      cursor: 'abc',
      direction: 'next',
    });

    expect(String(pedido.params)).toBe('cursor=abc&direction=next');
  });
});
