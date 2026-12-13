import { describe, expect, it } from 'vitest';
import { ModoDaDeliberacao } from '@uniplus/shared-data/selecao';
import { bancaParaDocumento, bancaParaModelo } from '../adaptadores/banca.adaptador';
import {
  definirLimiteDeCadastrosPorAvaliador,
  definirModalidadesDaConvocacao,
  trocarParaExato,
  trocarParaFaixa,
} from './composicao-da-banca.edicao';

const banca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  futuro: 7,
  modalidadesDaConvocacao: ['A'],
  limiteDeCadastrosPorAvaliador: 2,
  formaDeAtribuicaoAosAvaliadores: 'MANUAL' as const,
  regraDeDeliberacao: {
    modo: ModoDaDeliberacao.ATO_INDIVIDUAL,
    integrantes: 3,
    temVicePresidente: false,
    futuro: 'valor',
  },
};

describe('composicao da banca', () => {
  it('preserva campos e ausencias na ida e volta', () => {
    expect(bancaParaDocumento(banca, bancaParaModelo(banca))).toEqual(banca);
    const antiga = { chave: 'antiga', tipoBancaCodigo: 'TIPO' };
    expect(bancaParaDocumento(antiga, bancaParaModelo(antiga))).toEqual(antiga);
  });
  it('troca faixa e quantidade exata sem manter ambas', () => {
    const faixa = trocarParaFaixa(banca, { minimo: 3, maximo: 5 });
    expect(faixa.regraDeDeliberacao).toEqual({
      modo: ModoDaDeliberacao.ATO_INDIVIDUAL,
      faixaDeIntegrantes: { minimo: 3, maximo: 5 },
      temVicePresidente: false,
      futuro: 'valor',
    });
    expect(trocarParaExato(faixa, 3)).toEqual(banca);
    const modelo = bancaParaModelo(banca);
    if (!modelo.regraDeDeliberacao) throw new Error('Regra ausente');
    const editada = bancaParaDocumento(banca, {
      ...modelo,
      regraDeDeliberacao: {
        ...modelo.regraDeDeliberacao,
        faixaDeIntegrantes: { minimo: 3, maximo: 5 },
      },
    });
    expect(editada.regraDeDeliberacao?.integrantes).toBeUndefined();
    const modeloDaFaixa = bancaParaModelo(editada);
    if (!modeloDaFaixa.regraDeDeliberacao) throw new Error('Regra ausente');
    const exata = bancaParaDocumento(editada, {
      ...modeloDaFaixa,
      regraDeDeliberacao: { ...modeloDaFaixa.regraDeDeliberacao, integrantes: '3' },
    });
    expect(exata).toEqual(banca);
  });
  it('recusa limites invalidos e remove repeticoes preservando a ordem', () => {
    for (const valor of [0, -1, 1.5, NaN])
      expect(definirLimiteDeCadastrosPorAvaliador(banca, valor)).toEqual({
        banca,
        motivo: 'Informe um número inteiro maior que zero.',
      });
    expect(definirModalidadesDaConvocacao(banca, ['B', 'A', 'B']).modalidadesDaConvocacao).toEqual([
      'B',
      'A',
    ]);
  });
});
