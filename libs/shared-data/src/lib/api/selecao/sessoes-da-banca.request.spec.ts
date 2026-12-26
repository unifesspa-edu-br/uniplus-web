import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
} from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { resumoDasSessoesDaBancaRequest, sessoesDaBancaRequest } from './sessoes-da-banca.request';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const BANCA = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b';

describe('leituras da agenda das sessões da banca', () => {
  it('a lista pede a rota da banca e o tipo de conteúdo próprio, só com o limite', () => {
    const pedido = sessoesDaBancaRequest('', LOCAL, null, { limit: 50 });

    expect(pedido.url).toBe(`${BANCA}/sessoes`);
    expect(pedido.params?.toString()).toBe('limit=50');
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'sessao-da-banca',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('a lista envia a chamada escolhida com o cursor da navegação', () => {
    const pagina = { cursor: 'seguinte', direction: 'next' } as const;
    const pedido = sessoesDaBancaRequest('', LOCAL, 'c1', pagina);

    expect(pedido.params?.toString()).toBe('chamadaId=c1&cursor=seguinte&direction=next');
  });

  it('o resumo pede a rota e o tipo de conteúdo próprios', () => {
    const pedido = resumoDasSessoesDaBancaRequest('', LOCAL);

    expect(pedido.url).toBe(`${BANCA}/resumo-das-sessoes`);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'resumo-das-sessoes-da-banca',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });
});
