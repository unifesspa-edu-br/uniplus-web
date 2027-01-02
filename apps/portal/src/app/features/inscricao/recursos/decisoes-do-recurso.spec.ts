import { describe, expect, it } from 'vitest';
import type { DecisaoContestadaDto, DecisaoPublicadaDto } from '@uniplus/shared-data/selecao';

import {
  decisaoPublicadaDe,
  decisoesDoEnvio,
  decisoesJaContestadas,
  decisoesMarcadasDeInicio,
  decisoesMarcaveis,
  nomeDaDecisao,
} from './decisoes-do-recurso';
import { CLASSIFICACAO, NOTA, decisao } from './recurso.testing';

const CONTESTAVEIS = [CLASSIFICACAO, NOTA];

/** A mesma decisão, com as chaves em outra ordem, como outra resposta da API pode trazê-la. */
function comOutraOrdemDeChaves(original: DecisaoContestadaDto): DecisaoContestadaDto {
  return Object.fromEntries(Object.entries(original).reverse()) as unknown as DecisaoContestadaDto;
}

describe('decisões já contestadas e que podem ser marcadas', () => {
  const contestadas = [comOutraOrdemDeChaves(CLASSIFICACAO.decisao)];

  it('separa pelo conteúdo da decisão, sem depender da ordem das chaves', () => {
    expect(decisoesJaContestadas(CONTESTAVEIS, contestadas)).toEqual([CLASSIFICACAO]);
    expect(decisoesMarcaveis(CONTESTAVEIS, contestadas, 'alterar')).toEqual([NOTA]);
  });

  it('decisões que só diferem na parte contestada são decisões diferentes', () => {
    const daArea = {
      ...NOTA,
      decisao: { ...NOTA.decisao, alvo: { itemDeAvaliacaoId: null, areaDoEnem: 'REDACAO' } },
    };

    expect(decisoesMarcaveis([NOTA, daArea], [NOTA.decisao], 'alterar')).toEqual([daArea]);
  });

  it('só na consulta nada pode ser marcado', () => {
    expect(decisoesMarcaveis(CONTESTAVEIS, [], 'soLeitura')).toEqual([]);
  });
});

describe('decisoesMarcadasDeInicio', () => {
  it('a decisão única já vem marcada na apresentação', () => {
    expect(decisoesMarcadasDeInicio([NOTA], 'apresentar')).toEqual([NOTA.decisao]);
  });

  it('com mais de uma decisão, a pessoa escolhe', () => {
    expect(decisoesMarcadasDeInicio(CONTESTAVEIS, 'apresentar')).toEqual([]);
  });

  it('na alteração, nem a decisão única vem marcada', () => {
    expect(decisoesMarcadasDeInicio([NOTA], 'alterar')).toEqual([]);
  });
});

describe('decisoesDoEnvio', () => {
  it('leva todas as já contestadas e as marcadas que ainda podem ser marcadas', () => {
    const contestadas = [CLASSIFICACAO.decisao];

    expect(decisoesDoEnvio(contestadas, [NOTA], [NOTA.decisao])).toEqual([
      CLASSIFICACAO.decisao,
      NOTA.decisao,
    ]);
  });

  it('a decisão marcada que passou a constar do recurso gravado vai uma vez só', () => {
    const contestadas = [CLASSIFICACAO.decisao];

    expect(decisoesDoEnvio(contestadas, [NOTA], [CLASSIFICACAO.decisao])).toEqual(contestadas);
  });
});

describe('nomeDaDecisao', () => {
  it('diz o nome e o lugar da decisão, e nulo para a que a lista não traz', () => {
    expect(nomeDaDecisao(CONTESTAVEIS, NOTA.decisao)).toBe('Nota da etapa (Resultado Final)');
    expect(nomeDaDecisao(CONTESTAVEIS, decisao('OUTRA'))).toBeNull();
  });
});

describe('decisaoPublicadaDe', () => {
  const publicadaDe = (decisaoRespondida: DecisaoContestadaDto): DecisaoPublicadaDto => ({
    decisao: decisaoRespondida,
    resultado: {
      codigo: 'DEFERIDO' as DecisaoPublicadaDto['resultado']['codigo'],
      rotulo: 'Deferido',
    },
    motivo: null,
    justificativa: 'Justificativa fictícia.',
    banca: { codigo: 'BANCA', nome: 'Banca de classificação' },
    unidadeResponsavel: 'Unidade fictícia',
    publicadaEm: '2027-01-27T14:05:09Z',
  });

  it('acha a resposta pelo conteúdo da decisão, sem depender da ordem das chaves', () => {
    const publicada = publicadaDe(comOutraOrdemDeChaves(NOTA.decisao));

    expect(decisaoPublicadaDe([publicada], NOTA.decisao)).toBe(publicada);
  });

  it('é nulo para a decisão sem publicação', () => {
    const publicadas = [publicadaDe(CLASSIFICACAO.decisao)];

    expect(decisaoPublicadaDe(publicadas, NOTA.decisao)).toBeNull();
    expect(decisaoPublicadaDe([], NOTA.decisao)).toBeNull();
  });

  it.each([
    ['na chamada', { chamadaId: 'outra-chamada' }],
    ['na etapa', { etapaProcessoId: 'outra-etapa' }],
  ])('não dá a resposta de uma decisão que só difere %s', (_nome, diferenca) => {
    const outra = { ...NOTA.decisao, ...diferenca };
    const publicadas = [publicadaDe(outra)];

    expect(decisaoPublicadaDe(publicadas, NOTA.decisao)).toBeNull();
    expect(decisaoPublicadaDe(publicadas, outra)).toBe(publicadas[0]);
  });
});
