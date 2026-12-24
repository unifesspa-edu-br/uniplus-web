import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { diferencasDasBancas } from '../bancas/diferencas-das-bancas';
import { mudancasDasBancas } from './bancas-no-resumo';
import type { NomesDosCadastros } from './situacao-no-arquivo';

const nomes = {
  banca: () => 'Banca de exemplo',
  unidade: (codigo: string) => codigo,
  rotulos: new Map([
    ['A', 'Ampla'],
    ['B', 'Escola pública'],
    ['COLEGIADA', 'Colegiada, com votação'],
    ['MAIORIA', 'Maioria simples'],
  ]),
} as Partial<NomesDosCadastros> as NomesDosCadastros;
const com = (...bancas: object[]) =>
  ({
    distribuicaoVagas: [{ modalidades: ['A', 'B', 'C'].map((codigo) => ({ codigo })) }],
    etapas: [
      {
        chave: 'e',
        nome: 'Análise',
        bancas: bancas.map((banca, posicao) => ({ chave: `b${posicao}`, ...banca })),
      },
    ],
  }) as unknown as DocumentoDaConfiguracao;
const incluidas = (...bancas: object[]) => mudancasDasBancas(com(), com(...bancas), nomes)[0];

describe('mudancasDasBancas', () => {
  it('reúne as bancas iguais e diz quantas atendem cada parte das modalidades', () => {
    const { itens, detalhes, total } = incluidas(
      { modalidadesDaConvocacao: ['A', 'B'] },
      { modalidadesDaConvocacao: ['A', 'B'] },
      { modalidadesDaConvocacao: ['B'] },
    );

    expect(itens).toEqual(['Banca de exemplo, etapa Análise: 3 incluídas']);
    expect(total).toBe(3);
    expect(detalhes).toEqual([
      [
        {
          texto: 'Modalidades atendidas: somente 2 modalidades (2 bancas)',
          itens: ['A — Ampla', 'B — Escola pública'],
        },
        { texto: 'Modalidades atendidas: somente B — Escola pública (1 banca)' },
      ],
    ]);
  });

  it('não repete a lista quando a banca atende todas, uma a uma', () => {
    expect(incluidas({ modalidadesDaConvocacao: ['A', 'B', 'C'] }).detalhes).toEqual([
      [{ texto: 'Modalidades atendidas: as 3 modalidades do processo, uma a uma' }],
    ]);
  });

  it('mostra a forma de decidir pelo nome, só com o que a regra declara', () => {
    const regraDeDeliberacao = {
      modo: 'COLEGIADA',
      integrantes: 3,
      suplentes: 0,
      quorum: 2,
      criterio: 'MAIORIA',
    };
    const [[, decisao]] = incluidas({ regraDeDeliberacao }).detalhes ?? [];

    expect(decisao).toEqual({
      texto:
        'Modo de deliberação: Colegiada, com votação; número de titulares: 3; suplentes: 0; mínimo de votos: 2; critério de votação: Maioria simples',
    });
  });
});

describe('diferencasDasBancas', () => {
  const campos = (antes: object, depois: object) =>
    diferencasDasBancas(com(antes), com(depois)).flatMap((item) =>
      item.campos.map(({ campo }) => campo),
    );

  it('mostra os candidatos atendidos e o impedimento de julgar o recurso', () => {
    const depois = {
      categoriasDocumentoCodigos: ['RENDA'],
      impedeQuemAvaliouDeJulgarORecurso: true,
    };

    expect(campos({}, depois)).toEqual(Object.keys(depois));
  });

  it('trata a lista vazia e o impedimento não declarado como a ausência deles', () => {
    const depois = { categoriasDocumentoCodigos: [], impedeQuemAvaliouDeJulgarORecurso: false };

    expect(campos({}, depois)).toEqual([]);
  });
});
