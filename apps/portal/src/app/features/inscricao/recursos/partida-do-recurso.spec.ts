import { describe, expect, it } from 'vitest';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { partidaDoRecurso } from './partida-do-recurso';
import { CLASSIFICACAO } from './recurso.testing';

describe('partida do recurso', () => {
  it('inicia sem respostas e conserva as decisões marcadas', () => {
    const partida = partidaDoRecurso(FORMULARIO_DE_INSCRICAO_MOCK, null, [CLASSIFICACAO.decisao]);
    expect(partida.inicial).toEqual({ respostas: {}, grupos: {} });
    expect(partida.termosAceitos).toEqual([]);
    expect(partida.decisoesMarcadas).toEqual([CLASSIFICACAO.decisao]);
  });
});
