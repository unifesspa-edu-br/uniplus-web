import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import {
  pessoaNoCalculoRequest,
  pessoasDoCalculoRequest,
  type ConsultaDasPessoas,
} from './pessoas-do-calculo.request';

const CONSULTA: ConsultaDasPessoas = {
  processoId: 'processo',
  produtoId: 'produto',
  calculoId: 'calculo',
  ofertaCursoOrigemId: 'curso',
  situacao: null,
  modalidade: null,
  remanejadas: false,
};

describe('pessoasDoCalculoRequest', () => {
  it('pede o total na primeira página e não envia filtro que não foi escolhido', () => {
    const pedido = pessoasDoCalculoRequest('http://api', CONSULTA, { limit: 50 });

    expect(pedido.url).toBe(
      'http://api/api/selecao/processos-seletivos/processo/produtos-previstos/produto' +
        '/calculos-da-classificacao/calculo/cursos/curso/pessoas',
    );
    expect(String(pedido.params)).toBe('limit=50&include_total=true');
  });

  it('envia os filtros escolhidos junto do cursor, sem pedir o total de novo', () => {
    const consulta = {
      ...CONSULTA,
      situacao: 'LISTA_DE_ESPERA',
      modalidade: 'LB_PPI',
      remanejadas: true,
    } as const;

    const pedido = pessoasDoCalculoRequest('http://api', consulta, {
      cursor: 'abc',
      direction: 'next',
    });

    expect(String(pedido.params)).toBe(
      'situacao=LISTA_DE_ESPERA&modalidade=LB_PPI&remanejadas=true&cursor=abc&direction=next',
    );
  });

  it('pede uma pessoa do curso pela inscrição', () => {
    const pedido = pessoaNoCalculoRequest('http://api', { ...CONSULTA, inscricaoId: 'i-1' });

    expect(pedido.url).toContain('/cursos/curso/pessoas/i-1');
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'detalhe-da-pessoa-do-calculo-da-classificacao',
      version: 1,
    });
  });
});
