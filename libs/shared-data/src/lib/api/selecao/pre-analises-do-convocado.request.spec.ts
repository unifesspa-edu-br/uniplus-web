import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { preAnalisesDoConvocadoRequest } from './pre-analises-do-convocado.request';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };

describe('preAnalisesDoConvocadoRequest', () => {
  it('lê as pré-análises do cadastro com o tipo de conteúdo da consulta', () => {
    const pedido = preAnalisesDoConvocadoRequest('', LOCAL, 'a1');

    expect(pedido.url).toBe(
      '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1/pre-analises',
    );
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'pre-analise-do-convocado',
      version: 1,
    });
  });
});
