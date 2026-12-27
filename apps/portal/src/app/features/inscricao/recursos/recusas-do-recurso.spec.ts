import { describe, expect, it } from 'vitest';
import { mockProblemDetails, mockValidationError } from '@uniplus/shared-testing';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { recusasDoRecurso } from './recusas-do-recurso';
import { DOCUMENTO_NAO_ACEITO } from './recurso.testing';

describe('recusas do recurso', () => {
  it('reconhece o campo indexado enviado pela API para decisão não contestável', () => {
    const errors = [
      mockValidationError({
        field: 'decisoes[0]',
        code: 'uniplus.selecao.recurso.decisao_nao_contestavel',
        message: 'Esta decisão não está entre as que você pode contestar neste prazo.',
      }),
    ];
    const recusas = recusasDoRecurso(mockProblemDetails({ errors }), {
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      simulacao: { respostas: {} },
      nomesDasDecisoes: ['Classificação'],
    });
    expect(recusas.dasDecisoes).toEqual([
      'Classificação: Esta decisão não está entre as que você pode contestar neste prazo.',
    ]);
  });
  it('identifica documento e pessoa na mensagem da API', () => {
    const errors = [
      mockValidationError({
        field: 'documentos.exigencia.pessoa-1',
        code: 'uniplus.selecao.recurso.documento_indeferido_nao_anexado',
        message: 'Anexe o documento.',
      }),
    ];
    const recusas = recusasDoRecurso(mockProblemDetails({ errors }), {
      formulario: FORMULARIO_DE_INSCRICAO_MOCK,
      simulacao: { respostas: {} },
      nomesDasDecisoes: [],
      documentosNaoAceitos: [DOCUMENTO_NAO_ACEITO],
    });
    expect(recusas.emTexto).toEqual(['Comprovante — Pessoa um: Anexe o documento.']);
  });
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
    expect(recusas.emTexto).toContain('Prazo.');
    expect(recusas.gerais).toContain('Outra recusa.');
  });
});
