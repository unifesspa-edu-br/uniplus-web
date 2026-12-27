import type {
  ImpedimentoDaPreAnaliseDto,
  PreAnaliseDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  LIMITE_DE_PEDIDOS,
  aceitaPedido,
  motivoParaNaoPedir,
  motivosParaNaoConcluir,
} from './impedimentos-da-pre-analise';

/** A API pode mandar como nulo o campo que o impedimento não traz. */
const COM_NULOS = {
  formularioCodigo: null,
  exigenciaId: null,
  dadoCodigo: null,
  ocorrenciaId: null,
  chave: null,
} as unknown as ImpedimentoDaPreAnaliseDto;

const PRE: PreAnaliseDoCadastroDto = {
  formularios: [
    { formularioCodigo: 'aberto', fimDoPrazo: '2027-02-05T15:00:00Z', prazoEncerrado: false },
    { formularioCodigo: 'encerrado', fimDoPrazo: '2027-02-01T15:00:00Z', prazoEncerrado: true },
  ],
  motivos: [{ motivoId: 'm1', codigo: 'ILEGIVEL', descricao: 'Documento ilegível' }],
  temReenvioParaRever: false,
  podeConcluir: true,
  impedimentosDaConclusao: [],
  podeReabrir: false,
  impedimentosDaReabertura: [],
};

describe('regras do que a pré-análise oferece', () => {
  it('o impedimento com os campos vazios como nulo vale para o cadastro inteiro', () => {
    const impedimento = { ...COM_NULOS, codigo: 'outro', mensagem: 'Motivo do cadastro inteiro.' };
    const pre = { ...PRE, podeConcluir: false, impedimentosDaConclusao: [impedimento] };

    expect(motivosParaNaoConcluir(pre)).toEqual(['Motivo do cadastro inteiro.']);
  });

  it.each([
    ['documento em formulário aberto', { formularioCodigo: 'aberto', exigenciaId: 'x' }, true],
    ['dado em formulário aberto', { formularioCodigo: 'aberto', dadoCodigo: 'D' }, true],
    ['prazo encerrado', { formularioCodigo: 'encerrado', exigenciaId: 'x' }, false],
    ['sem formulário', { exigenciaId: 'x' }, false],
    ['sem identificador', { formularioCodigo: 'aberto' }, false],
  ])('aceita pedido só com item, formulário e prazo: %s', (_caso, ponto, esperado) => {
    expect(aceitaPedido(PRE, { titulo: 'Item', pedidos: [], ...ponto })).toBe(esperado);
  });

  it('sem motivo no edital, ou no limite de pedidos, diz por que não se pede', () => {
    expect(motivoParaNaoPedir({ ...PRE, motivos: [] }, 0)).toBe(
      'O edital não traz motivo para pedir reenvio. Você pode concluir sem pedido.',
    );
    expect(motivoParaNaoPedir(PRE, LIMITE_DE_PEDIDOS - 1)).toBeNull();
    expect(motivoParaNaoPedir(PRE, LIMITE_DE_PEDIDOS)).toContain('já tem 100 pedidos');
  });
});
