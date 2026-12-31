import { VENDOR_MIME_TOKEN, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import {
  parecerDaInscricaoRequest,
  pareceresDaClassificacaoRequest,
  situacaoDosPareceresRequest,
} from './pareceres-da-classificacao.request';

const LOCAL = { processoId: 'p', faseId: 'f', bancaId: 'b c' };
const ROTA = '/api/selecao/processos-seletivos/p/fases/f/bancas/b%20c/pareceres-da-classificacao';
const CONSULTA = {
  calculoId: 'calculo',
  filtro: { sentido: 'DESFAVORAVEL', situacaoDoParecer: null, grupoDeCausas: '1-0' },
} as const;

function tipoPedido(pedido: ReturnType<typeof situacaoDosPareceresRequest>): string | null {
  const declarado = pedido.context?.get(VENDOR_MIME_TOKEN);
  return declarado ? buildVendorMimeAccept(declarado.resource, declarado.version) : null;
}

describe('leituras dos pareceres da classificação', () => {
  it('pede a situação dos resultados da fase', () => {
    const pedido = situacaoDosPareceresRequest('', LOCAL);

    expect(pedido.url).toBe(`${ROTA}/situacao`);
    expect(tipoPedido(pedido)).toBe(
      buildVendorMimeAccept('situacao-dos-pareceres-da-classificacao', 1),
    );
  });

  it('pede a lista de um cálculo só com os filtros escolhidos', () => {
    const pedido = pareceresDaClassificacaoRequest('', LOCAL, CONSULTA, { limit: 50 });

    expect(pedido.url).toBe(ROTA);
    expect(String(pedido.params)).toBe(
      'calculoId=calculo&sentido=DESFAVORAVEL&grupoDeCausas=1-0&limit=50&include_total=true',
    );
    expect(tipoPedido(pedido)).toBe(
      buildVendorMimeAccept('inscricao-com-parecer-da-classificacao', 1),
    );
  });

  it('pede uma inscrição do cálculo, com o texto do parecer', () => {
    const pedido = parecerDaInscricaoRequest('', LOCAL, 'calculo', 'inscricao 1');

    expect(pedido.url).toBe(`${ROTA}/inscricao%201`);
    expect(String(pedido.params)).toBe('calculoId=calculo');
    expect(tipoPedido(pedido)).toBe(buildVendorMimeAccept('parecer-da-classificacao', 1));
  });
});
