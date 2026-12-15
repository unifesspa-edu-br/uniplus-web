import { FormaDeAtribuicaoAosAvaliadores } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  ModoDaDeliberacao,
  CriterioDaDeliberacao,
  DesempateDaDeliberacao,
  EncerramentoDaDeliberacao,
  SemUnanimidadeNaDeliberacao,
} from '@uniplus/shared-data/selecao';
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
  formaDeAtribuicaoAosAvaliadores: FormaDeAtribuicaoAosAvaliadores.MANUAL,
  regraDeDeliberacao: {
    modo: ModoDaDeliberacao.ATO_INDIVIDUAL,
    integrantes: 3,
    temVicePresidente: false,
    futuro: 'valor',
  },
};

describe('composicao da banca', () => {
  it('grava a lista vazia de modalidades', () => {
    expect(definirModalidadesDaConvocacao(banca, []).modalidadesDaConvocacao).toEqual([]);
  });
  it('retira a declaração de modalidades', () => {
    expect(definirModalidadesDaConvocacao(banca, undefined)).not.toHaveProperty(
      'modalidadesDaConvocacao',
    );
  });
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

describe('normalização da composição no documento', () => {
  const original = {
    ...banca,
    regraDeDeliberacao: {
      modo: ModoDaDeliberacao.COLEGIADA_COM_VOTACAO,
      integrantes: 3,
      quorum: 3,
      encerramento: EncerramentoDaDeliberacao.TODOS_OS_TITULARES,
      criterio: CriterioDaDeliberacao.MAIORIA_SIMPLES,
      desempate: DesempateDaDeliberacao.VOTO_DA_PRESIDENCIA,
      desempateRotulo: 'Desempate',
    },
  };
  it('acompanha o tamanho exato e normaliza ao escolher faixa', () => {
    const cinco = trocarParaExato(original, 5);
    expect(cinco.regraDeDeliberacao?.quorum).toBe(5);
    expect(
      trocarParaFaixa(cinco, { minimo: 3, maximo: 5 }).regraDeDeliberacao?.quorum,
    ).toBeUndefined();
  });
  it('descarta desempate e rótulo ao reduzir para um', () => {
    const regra = trocarParaExato(original, 1).regraDeDeliberacao;
    expect(regra).not.toHaveProperty('desempate');
    expect(regra).not.toHaveProperty('desempateRotulo');
  });
  it('descarta resultado sem unanimidade e rótulo ao reduzir para um', () => {
    const unanimidade = {
      ...original,
      regraDeDeliberacao: {
        ...original.regraDeDeliberacao,
        criterio: CriterioDaDeliberacao.UNANIMIDADE,
        semUnanimidade: SemUnanimidadeNaDeliberacao.FAVORAVEL,
        semUnanimidadeRotulo: 'Resultado',
      },
    };
    const regra = trocarParaExato(unanimidade, 1).regraDeDeliberacao;
    expect(regra).not.toHaveProperty('semUnanimidade');
    expect(regra).not.toHaveProperty('semUnanimidadeRotulo');
  });
});
