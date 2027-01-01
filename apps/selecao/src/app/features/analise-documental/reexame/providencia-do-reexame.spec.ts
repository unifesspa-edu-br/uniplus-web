import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { documentosDoReexame } from './documento-do-reexame';
import { providenciaDoReexame } from './providencia-do-reexame';
import { reexameAberto } from './reexame.testing';

const EM_TELA = documentosDoReexame(reexameAberto());

function recusa(status: number, code: string, errors?: ProblemDetails['errors']): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Recusa',
    status,
    code,
    traceId: 't',
    ...(errors ? { errors } : {}),
  };
}

describe('providência do reexame', () => {
  it.each([
    [404, 'uniplus.selecao.recurso.reexame_nao_encontrado', 'retirar'],
    [403, 'uniplus.auth.impedido_por_inscricao_no_processo', 'retirar'],
    [403, 'uniplus.auth.forbidden', 'conferir'],
    [409, 'uniplus.selecao.recurso.reexame_ja_concluido', 'reler'],
    [409, 'uniplus.selecao.recurso.arquivo_em_verificacao', 'reler'],
    [400, 'uniplus.selecao.recurso.filtro_de_situacao_invalido', 'nenhuma'],
    [422, 'uniplus.selecao.parecer_da_inscricao.texto_invalido', 'nenhuma'],
  ])('a recusa %s %s pede %s', (status, code, esperado) => {
    expect(providenciaDoReexame(recusa(status, code), EM_TELA)).toBe(esperado);
  });

  it('lê de novo quando o 422 aponta documento que não está na tela', () => {
    const fora = recusa(422, 'uniplus.selecao.parecer_da_banca.resultado_invalido', [
      {
        code: 'uniplus.selecao.parecer_da_banca.item_sem_decisao',
        message: 'Falta decidir este documento.',
        identificadores: [{ lista: 'itens', identificador: 'i9' }],
      },
    ]);
    expect(providenciaDoReexame(fora, EM_TELA)).toBe('reler');
  });

  it('não lê de novo quando o 422 aponta documento que está na tela ou não aponta documento', () => {
    const naTela = recusa(422, 'uniplus.selecao.parecer_da_banca.resultado_invalido', [
      {
        code: 'uniplus.selecao.parecer_da_banca.item_sem_decisao',
        message: 'Falta decidir este documento.',
        identificadores: [{ lista: 'itens', identificador: 'i1' }],
      },
    ]);
    const semDocumento = recusa(422, 'uniplus.selecao.parecer_da_banca.resultado_invalido', [
      {
        code: 'uniplus.selecao.parecer_da_inscricao.texto_invalido',
        message: 'O texto não pode ter dado pessoal.',
      },
    ]);
    expect(providenciaDoReexame(naTela, EM_TELA)).toBe('nenhuma');
    expect(providenciaDoReexame(semDocumento, EM_TELA)).toBe('nenhuma');
  });
});
