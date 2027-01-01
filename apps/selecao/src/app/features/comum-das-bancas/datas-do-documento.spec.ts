import { SituacaoDaEntregaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { datasPedidas, datasQuandoAceito } from './datas-do-documento';

const ENTREGUE = { codigo: SituacaoDaEntregaCodigo.ENTREGUE };
const ENTREGUE_SEM_ACESSO = { codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO };
const NAO_ENTREGUE = { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE };

type PedidoDeDatas = {
  readonly pedeDataDeEmissao?: boolean;
  readonly pedeDataDeVencimento?: boolean;
};

const PEDIDOS: readonly (readonly [PedidoDeDatas, readonly string[]])[] = [
  [{}, []],
  [{ pedeDataDeEmissao: true }, ['dataDeEmissao']],
  [{ pedeDataDeVencimento: true }, ['dataDeVencimento']],
  [{ pedeDataDeEmissao: true, pedeDataDeVencimento: true }, ['dataDeEmissao', 'dataDeVencimento']],
];

describe('datas do documento', () => {
  it('oferece a data pedida mesmo quando o documento não foi entregue', () => {
    const item = {
      situacao: NAO_ENTREGUE,
      pedeDataDeEmissao: true,
      pedeDataDeVencimento: false,
    };

    expect(datasPedidas(item)).toEqual(['dataDeEmissao']);
    expect(datasQuandoAceito(item)).toEqual([]);
  });

  it('não pede data quando a exigência não pede nenhuma', () => {
    const item = {
      situacao: NAO_ENTREGUE,
      pedeDataDeEmissao: false,
      pedeDataDeVencimento: false,
    };

    expect(datasPedidas(item)).toEqual([]);
    expect(datasQuandoAceito(item)).toEqual([]);
  });

  it('independe da entrega para pedir as duas datas, na ordem da API', () => {
    const item = { situacao: NAO_ENTREGUE, pedeDataDeVencimento: true, pedeDataDeEmissao: true };

    expect(datasPedidas(item)).toEqual(['dataDeEmissao', 'dataDeVencimento']);
  });

  it.each([ENTREGUE, ENTREGUE_SEM_ACESSO])(
    'com a entrega em $codigo, as duas funções dão as datas pedidas',
    (situacao) => {
      for (const [pedidos, esperado] of PEDIDOS) {
        const item = { situacao, ...pedidos };

        expect(datasPedidas(item)).toEqual(esperado);
        expect(datasQuandoAceito(item)).toEqual(esperado);
      }
    },
  );
});
