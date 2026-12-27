import { describe, expect, it } from 'vitest';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { corpoDoRecurso } from './corpo-do-recurso';
import { CLASSIFICACAO } from './recurso.testing';

describe('corpoDoRecurso', () => {
  it('envia decisões, respostas, grupos e aceites completos', () => {
    const formulario = FORMULARIO_DE_INSCRICAO_MOCK;
    const termo = formulario.formulario.termos[0];
    const simulacao = {
      respostas: { JUSTIFICATIVA: 'Peço a análise.' },
      grupos: { ITENS: [{ id: '1' }] },
    };
    const corpo = corpoDoRecurso(formulario, { simulacao, termosAceitos: [termo.codigo] }, [
      CLASSIFICACAO.decisao,
    ]);
    expect(corpo).toEqual({
      decisoes: [CLASSIFICACAO.decisao],
      respostas: simulacao.respostas,
      grupos: { ITENS: [{ id: '1', respostas: {} }] },
      aceites: [
        {
          formularioCodigo: formulario.codigo,
          codigo: termo.codigo,
          versaoId: termo.versaoId,
          hashVersao: termo.conteudo.hashVersao,
        },
      ],
    });
  });
});
