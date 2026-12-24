import { describe, expect, it } from 'vitest';

import { CausaDaPendenciaDoCalculoCodigo } from './calculos-da-classificacao.contrato';
import { pendenciasDoCalculoRequest } from './pendencias-do-calculo.request';

const CONSULTA = {
  processoId: 'processo',
  produtoId: 'produto',
  causa: CausaDaPendenciaDoCalculoCodigo.SEM_MODALIDADE,
};

describe('pendenciasDoCalculoRequest', () => {
  it('pede a causa e o total na primeira página', () => {
    const pedido = pendenciasDoCalculoRequest('http://api', CONSULTA, { limit: 50 });

    expect(pedido.url).toBe(
      'http://api/api/selecao/processos-seletivos/processo/produtos-previstos/produto/calculos-da-classificacao/pendencias',
    );
    expect(String(pedido.params)).toBe('causa=SEM_MODALIDADE&limit=50&include_total=true');
  });

  it('não pede o total ao seguir o cursor', () => {
    const pedido = pendenciasDoCalculoRequest('http://api', CONSULTA, {
      cursor: 'abc',
      direction: 'next',
    });

    expect(String(pedido.params)).toBe('causa=SEM_MODALIDADE&cursor=abc&direction=next');
  });
});
