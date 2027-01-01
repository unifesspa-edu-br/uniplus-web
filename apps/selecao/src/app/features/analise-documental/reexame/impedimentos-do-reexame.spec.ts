import { SituacaoDaEntregaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { DOCUMENTO_SEM_ACESSO } from '../parecer/impedimentos-do-registro';
import { documentosDoReexame } from './documento-do-reexame';
import { impedimentosDoReexame } from './impedimentos-do-reexame';
import { reenviado, reexameAberto } from './reexame.testing';

const AGORA = 'Não é possível concluir este reexame agora.';

function pendentes(reexame = reexameAberto()) {
  return documentosDoReexame(reexame);
}

describe('impedimentos do reexame', () => {
  it('quando pode concluir, não impede', () => {
    expect(impedimentosDoReexame(reexameAberto({ podeConcluir: true }), pendentes())).toEqual([]);
  });

  it('quando podeConcluir é false, mostra os impedimentos da API ou a falta de permissão', () => {
    const semMensagem = reexameAberto({ podeConcluir: false });
    expect(impedimentosDoReexame(semMensagem, pendentes(semMensagem))).toEqual([AGORA]);

    const comMensagem = reexameAberto({
      podeConcluir: false,
      impedimentos: [{ codigo: 'x', mensagem: 'Banca encerrada.', itemId: 'i1' }],
    });
    expect(impedimentosDoReexame(comMensagem, pendentes(comMensagem))).toEqual([
      'Comprovante de renda: Banca encerrada.',
    ]);
  });

  it('quando podeConcluir está ausente, os impedimentos da API decidem', () => {
    const reexame = reexameAberto({
      impedimentos: [{ codigo: 'x', mensagem: 'Você não integra esta banca hoje.' }],
    });
    expect(impedimentosDoReexame(reexame, pendentes(reexame))).toEqual([
      'Você não integra esta banca hoje.',
    ]);
  });

  it('documento pendente sem acesso impede, mesmo sem mensagem da API', () => {
    const reexame = reexameAberto({
      itens: [
        reenviado({
          situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO, rotulo: 'Sem acesso' },
        }),
      ],
    });
    expect(impedimentosDoReexame(reexame, pendentes(reexame))).toEqual([DOCUMENTO_SEM_ACESSO]);
  });

  it('quando podeConcluir está ausente e não há impedimento, o envio decide', () => {
    expect(impedimentosDoReexame(reexameAberto(), pendentes())).toEqual([]);
  });

  it('mantém a mensagem da API mesmo sem documento em tela para citar', () => {
    const reexame = reexameAberto({
      itens: [],
      podeConcluir: false,
      impedimentos: [{ codigo: 'x', mensagem: 'Você não integra esta banca hoje.', itemId: 'i9' }],
    });
    expect(impedimentosDoReexame(reexame, pendentes(reexame))).toEqual([
      'Você não integra esta banca hoje.',
    ]);
  });
});
