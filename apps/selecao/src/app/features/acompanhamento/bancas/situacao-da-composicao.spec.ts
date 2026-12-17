import { describe, expect, it } from 'vitest';

import { composicao, designacao, PRESIDENCIA, VICE } from './bancas.testing';
import {
  integrantesEmOrdem,
  nomeDaDesignacao,
  presidenciaNoMomento,
} from './situacao-da-composicao';
import { TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';

const BETINA = designacao({ designacaoId: 'a', nome: 'Betina', ...PRESIDENCIA });
const HELENA = designacao({ designacaoId: 'b', nome: 'Helena', ...VICE });

function substituicao(inicio: string, fim: string) {
  return {
    id: 's',
    designacaoSubstituidaId: 'a',
    designacaoSubstitutaId: 'b',
    iniciadaEm: inicio,
    encerradaEm: fim,
    registradaEm: '2027-01-20T11:00:00Z',
  };
}

describe('presidenciaNoMomento', () => {
  it('é a presidência vigente quando não há substituição registrada', () => {
    expect(presidenciaNoMomento(composicao([BETINA, HELENA]))).toEqual({
      nome: 'Betina',
      porSubstituicao: false,
    });
  });

  it('é quem substitui durante o período da substituição, pela hora da consulta', () => {
    const durante = substituicao('2027-02-01T11:00:00Z', '2027-02-10T11:00:00Z');

    expect(presidenciaNoMomento(composicao([BETINA, HELENA], [durante]))).toEqual({
      nome: 'Helena',
      porSubstituicao: true,
    });
  });

  it('volta à titular depois do fim da substituição, inclusive do fim antecipado', () => {
    const encerrada = substituicao('2027-02-01T11:00:00Z', '2027-02-05T12:00:00Z');

    expect(presidenciaNoMomento(composicao([BETINA, HELENA], [encerrada]))?.nome).toBe('Betina');
  });

  it('não existe sem presidência titular vigente', () => {
    const revogada = designacao({ designacaoId: 'a', ...PRESIDENCIA, vigente: false });

    expect(presidenciaNoMomento(composicao([revogada, HELENA]))).toBeNull();
  });
});

describe('integrantesEmOrdem', () => {
  it('põe os titulares antes dos suplentes e, em cada grupo, presidência, vice e integrantes por nome', () => {
    const suplente = designacao({
      designacaoId: 'c',
      nome: 'Ana',
      titularidade: { codigo: TitularidadeNaBancaCodigo.SUPLENTE, rotulo: 'Suplente' },
    });
    const integranteZe = designacao({ designacaoId: 'd', nome: 'Zélia' });
    const integranteCarla = designacao({ designacaoId: 'e', nome: 'Carla' });

    const ordem = integrantesEmOrdem(
      composicao([suplente, integranteZe, HELENA, integranteCarla, BETINA]),
    ).map((item) => item.nome);

    expect(ordem).toEqual(['Betina', 'Helena', 'Carla', 'Zélia', 'Ana']);
  });
});

describe('nomeDaDesignacao', () => {
  it('devolve o nome informado e avisa quando a pessoa não tem nome', () => {
    const semNome = designacao({ designacaoId: 'f', nome: null });

    expect(nomeDaDesignacao(composicao([BETINA, semNome]), 'a', 'sem nome')).toBe('Betina');
    expect(nomeDaDesignacao(composicao([BETINA, semNome]), 'f', 'sem nome')).toBe('sem nome');
  });
});
