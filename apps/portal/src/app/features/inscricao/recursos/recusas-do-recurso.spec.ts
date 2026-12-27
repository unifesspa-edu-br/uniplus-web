import { describe, expect, it } from 'vitest';
import { mockProblemDetails, mockValidationError } from '@uniplus/shared-testing';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { recusasDoRecurso } from './recusas-do-recurso';

describe('recusas do recurso', () => {
  it('mantém duas recusas do mesmo campo do formulário', () => {
    const errors = [
      mockValidationError({ field: 'NOME', code: 'a', message: 'Primeira.' }),
      mockValidationError({ field: 'NOME', code: 'b', message: 'Segunda.' }),
    ];
    const recusas = recusasDoRecurso(mockProblemDetails({ errors }), {
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      simulacao: { respostas: {} },
      nomesDasDecisoes: [],
    });
    expect(recusas.doFormulario.map((recusa) => recusa.mensagem)).toEqual([
      'Primeira.',
      'Segunda.',
    ]);
  });

  it('mantém as mensagens da mesma decisão e do mesmo campo desconhecido', () => {
    const errors = [
      mockValidationError({ field: 'decisoes[0]', code: 'a', message: 'Primeira.' }),
      mockValidationError({ field: 'decisoes[0]', code: 'b', message: 'Segunda.' }),
      mockValidationError({ field: 'DESCONHECIDO', code: 'c', message: 'Terceira.' }),
      mockValidationError({ field: 'DESCONHECIDO', code: 'd', message: 'Quarta.' }),
    ];
    const recusas = recusasDoRecurso(mockProblemDetails({ errors }), {
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      simulacao: { respostas: {} },
      nomesDasDecisoes: ['Classificação'],
    });
    expect(recusas.dasDecisoes).toEqual(['Classificação: Primeira.', 'Classificação: Segunda.']);
    expect(recusas.gerais).toEqual(['Terceira.', 'Quarta.']);
  });

  it('reconhece a recusa do prazo sem descartar as outras', () => {
    const errors = [
      mockValidationError({ code: 'uniplus.selecao.recurso.fora_do_prazo', message: 'Prazo.' }),
      mockValidationError({ code: 'outro', message: 'Outra recusa.' }),
    ];
    const recusas = recusasDoRecurso(mockProblemDetails({ errors }), {
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      simulacao: { respostas: {} },
      nomesDasDecisoes: [],
    });
    expect(recusas.foraDoPrazo).toBe(true);
    expect(recusas.gerais).toContain('Outra recusa.');
  });
});
