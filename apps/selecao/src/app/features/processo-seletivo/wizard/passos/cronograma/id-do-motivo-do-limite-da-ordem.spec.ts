import { describe, expect, it } from 'vitest';
import { idDoMotivoDoLimiteDaOrdem } from './id-do-motivo-do-limite-da-ordem';

describe('idDoMotivoDoLimiteDaOrdem', () => {
  it.each([
    ['fase', -1, 0, 'cr-fase-subir-motivo-0'],
    ['fase', 1, 1, 'cr-fase-descer-motivo-1'],
    ['etapa', -1, 2, 'cr-etapa-subir-motivo-2'],
    ['etapa', 1, 3, 'cr-etapa-descer-motivo-3'],
  ] as const)('forma o id de %s na direção %i e posição %i', (entidade, direcao, posicao, id) => {
    expect(idDoMotivoDoLimiteDaOrdem(entidade, direcao, posicao)).toBe(id);
  });
});
