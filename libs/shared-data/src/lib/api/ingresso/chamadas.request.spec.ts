import { HttpContext } from '@angular/common/http';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
} from '@uniplus/shared-core/http';
import {
  chamadaDetalhadaRequest,
  chamadasDaFaseRequest,
  convocacoesDaChamadaRequest,
  propostaDaChamadaRequest,
  vinculosDaPropostaRequest,
} from './chamadas.request';

const BASE = 'http://api';
const FASE = { processoSeletivoId: 'p/1', faseId: 'f 2' };
const CHAMADAS = 'http://api/api/ingresso/processos-seletivos/p%2F1/fases/f%202/chamadas';

const tipo = (context: unknown) => (context as HttpContext).get(VENDOR_MIME_TOKEN);

describe('pedidos de leitura das chamadas', () => {
  it('lê a lista e o detalhe com o tipo de conteúdo de cada um', () => {
    const lista = chamadasDaFaseRequest(BASE, FASE);
    const detalhe = chamadaDetalhadaRequest(BASE, FASE, 'c/3');

    expect([lista.url, detalhe.url]).toEqual([CHAMADAS, `${CHAMADAS}/c%2F3`]);
    expect([tipo(lista.context), tipo(detalhe.context)]).toEqual([
      { resource: 'chamada-da-fase', version: 1 },
      { resource: 'chamada-detalhada', version: 1 },
    ]);
  });

  it('pede a primeira página das convocações pelo limite e as seguintes pelo cursor', () => {
    const rota = { ...FASE, chamadaId: 'c3' };
    const primeira = convocacoesDaChamadaRequest(rota, BASE, { limit: 50 });
    const seguinte = convocacoesDaChamadaRequest(rota, BASE, { cursor: 'abc', direction: 'next' });

    expect(primeira.url).toBe(`${CHAMADAS}/c3/convocacoes`);
    expect(tipo(primeira.context)).toEqual({ resource: 'convocacao-da-chamada', version: 1 });
    expect(String(primeira.params)).toBe('limit=50');
    expect(String(seguinte.params)).toBe('cursor=abc&direction=next');
  });

  it('pede a proposta pelo número da chamada', () => {
    const pedido = propostaDaChamadaRequest(BASE, FASE, 2);

    expect(pedido.url).toBe(`${CHAMADAS}/proposta`);
    expect(String(pedido.params)).toBe('numero=2');
    expect(tipo(pedido.context)).toEqual({ resource: 'proposta-de-chamada', version: 1 });
  });

  it('pede os vínculos somente para o curso informado', () => {
    const pedido = vinculosDaPropostaRequest(BASE, FASE, { numero: 2, ofertaCursoId: 'curso' });
    expect(pedido.url).toBe(`${CHAMADAS}/proposta/convocados/vinculo-ativo`);
    expect(tipo(pedido.context)).toEqual({ resource: 'vinculos-da-proposta', version: 1 });
  });

  it('informa o número, o curso e o tratamento da recusa na consulta de vínculos', () => {
    const pedido = vinculosDaPropostaRequest(BASE, FASE, { numero: 2, ofertaCursoId: 'curso' });
    expect(String(pedido.params)).toBe('numero=2&ofertaCursoId=curso');
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });
});
