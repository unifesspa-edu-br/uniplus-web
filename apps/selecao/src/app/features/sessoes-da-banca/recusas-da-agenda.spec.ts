import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import {
  listasDesatualizadas,
  outraPessoaMudouASessao,
  recusaDaAgenda,
  recusasPorPessoa,
} from './recusas-da-agenda';

function recusa(
  status: number,
  code = 'uniplus.teste.recusa',
  errors: readonly { field?: string; code: string; message: string }[] = [],
): RecusaDoComando {
  const problema = { type: '', title: 'Recusa.', status, code, traceId: '', errors };
  return { problema, incerta: false };
}

const CAUSAS = [
  { field: 'linkDaDiscussao', code: 'a', message: 'Os links são da mesma sala.' },
  { field: 'participantes[2].convocacaoId', code: 'b', message: 'Não é desta chamada.' },
  { code: 'c', message: 'Causa geral.' },
];

describe('recusas da agenda', () => {
  it('leva a causa ao campo apontado e todas ao aviso do diálogo', () => {
    const vista = recusaDaAgenda(recusa(422, 'x', CAUSAS));

    expect(vista.campos).toEqual({ linkDaDiscussao: 'Os links são da mesma sala.' });
    expect(vista.gerais.map(({ mensagem }) => mensagem)).toEqual(
      CAUSAS.map(({ message }) => message),
    );
  });

  it('leva a causa de uma pessoa à posição dela', () => {
    expect([...recusasPorPessoa(recusa(422, 'x', CAUSAS))]).toEqual([
      [2, ['Não é desta chamada.']],
    ]);
  });

  it.each([
    [recusa(412), true],
    [recusa(409, 'uniplus.selecao.sessao_da_banca.participacao_mudou'), true],
    [recusa(409, 'uniplus.selecao.sessao_da_banca.ja_iniciada'), false],
  ])('reconhece quando outra pessoa mudou a sessão (%#)', (entrada, mudou) => {
    expect(outraPessoaMudouASessao(entrada)).toBe(mudou);
  });

  it.each([
    [403, true],
    [404, true],
    [409, true],
    [422, false],
  ])('a recusa %i pede releitura: %s', (status, pede) => {
    expect(listasDesatualizadas(recusa(status))).toBe(pede);
  });
});
