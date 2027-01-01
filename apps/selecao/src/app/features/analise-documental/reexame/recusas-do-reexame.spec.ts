import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';
import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { DecisoesDosDocumentos } from '../../comum-das-bancas/decisoes-dos-documentos';
import { documentosDoReexame } from './documento-do-reexame';
import { recusaDoReexame } from './recusas-do-reexame';
import { DOCUMENTO_AGUARDANDO_VERIFICACAO, reenviado, reexameAberto } from './reexame.testing';

function telaComDecisao() {
  const decisoes = new DecisoesDosDocumentos();
  const reexame = reexameAberto({
    itens: [
      reenviado(),
      reenviado({
        itemId: 'i2',
        exigencia: { id: 'x2', nome: 'Declaração' },
        situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
      }),
    ],
  });
  const documentos = documentosDoReexame(reexame);
  decisoes.receber(
    documentos.filter(({ itemId }) => itemId === 'i1'),
    reexame.motivos,
  );
  decisoes.campos.controls['i1'].patchValue({
    resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
    motivoId: 'ilegivel',
    texto: 'Continua ilegível.',
    itensDoEdital: ['9.14'],
  });
  return { decisoes, enviados: decisoes.itensDoPedido(), documentos, reexame };
}

function problema(errors?: readonly ProblemValidationError[]): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Recusa',
    status: 422,
    code: 'uniplus.selecao.parecer_da_banca.resultado_invalido',
    traceId: 't',
    ...(errors ? { errors } : {}),
  };
}

describe('recusas do reexame', () => {
  it('sem recusa, não há erro nem aviso', () => {
    const { decisoes, enviados, documentos, reexame } = telaComDecisao();
    expect(recusaDoReexame(null, enviados, decisoes, documentos)).toEqual({
      erros: {},
      gerais: [],
      incerta: false,
    });
    expect(reexame.itens).toHaveLength(2);
  });

  it('põe a recusa do campo no documento apontado pela posição', () => {
    const { decisoes, enviados, documentos } = telaComDecisao();
    const recusa = recusaDoReexame(
      {
        problema: problema([
          {
            field: 'itens[0].texto',
            code: 'uniplus.selecao.parecer_da_inscricao.texto_invalido',
            message: 'O texto não pode ter dado pessoal.',
          },
        ]),
        incerta: false,
      },
      enviados,
      decisoes,
      documentos,
    );

    expect(recusa).toEqual({
      erros: { i1: { texto: 'O texto não pode ter dado pessoal.' } },
      gerais: [],
      incerta: false,
    });
  });

  it('reparte várias causas entre campo e resumo, sem perder nenhuma', () => {
    const { decisoes, enviados, documentos } = telaComDecisao();
    const recusa = recusaDoReexame(
      {
        problema: problema([
          {
            field: 'itens[0].itensDoEdital[0]',
            code: 'uniplus.selecao.parecer_da_banca.itens_do_edital_nao_admitidos',
            message: 'Item do edital inválido.',
          },
          {
            field: 'itens[0].resultado',
            code: 'uniplus.selecao.parecer_da_banca.resultado_invalido',
            message: 'Decisão inválida.',
          },
          {
            code: 'uniplus.selecao.recurso.fora_do_prazo',
            message: 'O prazo do recurso terminou.',
          },
          {
            field: 'itens[1].resultado',
            code: 'uniplus.selecao.parecer_da_banca.item_sem_decisao',
            message: 'Falta decidir este documento.',
            identificadores: [{ lista: 'itens', identificador: 'i2' }],
          },
        ]),
        incerta: false,
      },
      enviados,
      decisoes,
      documentos,
    );

    expect(recusa.erros).toEqual({
      i1: {
        itensDoEdital: '9.14: Item do edital inválido.',
        resultado: 'Decisão inválida.',
      },
    });
    expect(recusa.gerais.map(({ mensagem }) => mensagem)).toEqual([
      'O prazo do recurso terminou.',
      'Declaração: Falta decidir este documento.',
    ]);
  });

  it('mostra a mensagem da API no resumo quando a recusa não tem causas de campo', () => {
    const { decisoes, enviados, documentos } = telaComDecisao();
    const recusa = recusaDoReexame(
      {
        problema: problema(),
        incerta: false,
      },
      enviados,
      decisoes,
      documentos,
    );

    expect(recusa.erros).toEqual({});
    expect(recusa.gerais.map(({ mensagem }) => mensagem)).toEqual(['Recusa']);
  });

  it('numa recusa sem pedido enviado, todas as causas ficam no resumo', () => {
    const { decisoes, documentos } = telaComDecisao();
    const recusa = recusaDoReexame(
      {
        problema: problema([
          { code: 'uniplus.selecao.recurso.banca_encerrada', message: 'A banca foi encerrada.' },
        ]),
        incerta: false,
      },
      null,
      decisoes,
      documentos,
    );

    expect(recusa.gerais.map(({ mensagem }) => mensagem)).toEqual(['A banca foi encerrada.']);
  });
});
