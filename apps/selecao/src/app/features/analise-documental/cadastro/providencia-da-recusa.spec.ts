import { describe, expect, it } from 'vitest';

import { providenciaDaRecusa } from './providencia-da-recusa';

describe('providenciaDaRecusa', () => {
  it.each([
    [403, 'uniplus.auth.sem_permissao', 'conferir'],
    [403, 'uniplus.auth.impedido_por_inscricao_no_processo', 'retirar'],
    [404, 'uniplus.recurso.nao_encontrado', 'retirar'],
    [409, 'uniplus.selecao.avaliacao.nao_atribuida_a_voce', 'retirar'],
    [422, 'uniplus.selecao.avaliacao.resultado_publicado', 'retirar'],
    [409, 'uniplus.selecao.avaliacao.envio_em_andamento', 'reler'],
    [412, 'uniplus.selecao.avaliacao.precondicao_falhou', 'reler'],
    [428, 'uniplus.selecao.avaliacao.precondicao_requerida', 'reler'],
    [400, 'uniplus.precondicao_malformada', 'reler'],
    [422, 'uniplus.selecao.parecer_da_banca.item_sem_decisao', 'nenhuma'],
  ])('a recusa %s %s pede %s', (status, code, esperado) => {
    const problema = { type: 'about:blank', title: 'Recusa', status, code, traceId: 't' };

    expect(providenciaDaRecusa(problema)).toBe(esperado);
  });
});
