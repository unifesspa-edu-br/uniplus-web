import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { snapshotVigenteRequest } from './snapshot-vigente.request';

describe('snapshotVigenteRequest', () => {
  it('pede a versão publicada vigente do processo, na versão 1 do tipo de mídia', () => {
    const pedido = snapshotVigenteRequest('http://api', 'processo-1');

    expect(pedido.url).toBe(
      'http://api/api/selecao/processos-seletivos/processo-1/snapshot-vigente',
    );
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'snapshot-vigente-processo-seletivo',
      version: 1,
    });
  });
});
