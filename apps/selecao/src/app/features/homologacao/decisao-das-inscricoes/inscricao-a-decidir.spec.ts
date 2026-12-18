import { describe, expect, it } from 'vitest';
import type { InscricaoADecidir } from './inscricao-a-decidir';
describe('inscrição a decidir', () => {
  it('aceita projeção sem dados de exibição', () => {
    const inscricao: InscricaoADecidir = {
      id: 'id-ficticio',
      referencia: 'CTICIO',
      numero: null,
      nome: null,
    };
    expect(inscricao.numero).toBeNull();
    expect(inscricao.nome).toBeNull();
  });
});
