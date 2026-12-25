import { describe, expect, it } from 'vitest';

import { titulosDasOcorrencias } from './ocorrencia-do-candidato';

const candidato = { PARENTESCO_MEMBRO_FAMILIA: 'PROPRIO_CANDIDATO' };
const filho = { PARENTESCO_MEMBRO_FAMILIA: 'FILHO' };

const grupo = (incluiCandidato: boolean, ...dados: string[]) => ({
  ocorrencias: { incluiCandidato },
  subitens: dados.map((dadoCodigo) => ({ dadoCodigo })),
});
const comNome = (nome: string) => ({ ...filho, NOME_MEMBRO_FAMILIA: nome });

describe('titulosDasOcorrencias', () => {
  it('chama o candidato de "Você" e numera os integrantes a partir de 1', () => {
    expect(titulosDasOcorrencias(grupo(true), [filho, candidato, filho])).toEqual([
      'Integrante 1',
      'Você',
      'Integrante 2',
    ]);
  });

  it('só a primeira ocorrência com o parentesco do candidato é a dele', () => {
    expect(titulosDasOcorrencias(grupo(true), [candidato, candidato])).toEqual([
      'Você',
      'Integrante 1',
    ]);
  });

  it('no grupo que não inclui o candidato, todos são integrantes', () => {
    expect(titulosDasOcorrencias(grupo(false), [candidato, null])).toEqual([
      'Integrante 1',
      'Integrante 2',
    ]);
  });

  it('chama o integrante pelo nome informado, sem os espaços das pontas', () => {
    const respostas = [candidato, comNome('  Marina Exemplo '), comNome('Caio Exemplo')];

    expect(titulosDasOcorrencias(grupo(true, 'NOME_MEMBRO_FAMILIA'), respostas)).toEqual([
      'Você',
      'Marina Exemplo',
      'Caio Exemplo',
    ]);
  });

  it('a ocorrência do candidato continua "Você", mesmo com nome', () => {
    const respostas = [{ ...candidato, NOME_MEMBRO_FAMILIA: 'Helena Exemplo' }];

    expect(titulosDasOcorrencias(grupo(true, 'NOME_MEMBRO_FAMILIA'), respostas)).toEqual(['Você']);
  });

  it('sem o nome, ou só com espaços, fica "Integrante" e o número', () => {
    const respostas = [comNome('Marina Exemplo'), comNome('   '), filho];

    expect(titulosDasOcorrencias(grupo(false, 'NOME_MEMBRO_FAMILIA'), respostas)).toEqual([
      'Marina Exemplo',
      'Integrante 2',
      'Integrante 3',
    ]);
  });

  it('o grupo que não pergunta o nome continua com "Integrante" e o número', () => {
    expect(titulosDasOcorrencias(grupo(false, 'RENDA'), [comNome('Marina Exemplo')])).toEqual([
      'Integrante 1',
    ]);
  });

  it('o nome repetido, mesmo com outra caixa, leva o número ao lado', () => {
    const respostas = [
      comNome('Marina Exemplo'),
      comNome('Caio Exemplo'),
      comNome('MARINA EXEMPLO'),
    ];

    expect(titulosDasOcorrencias(grupo(false, 'NOME_MEMBRO_FAMILIA'), respostas)).toEqual([
      'Marina Exemplo (Integrante 1)',
      'Caio Exemplo',
      'MARINA EXEMPLO (Integrante 3)',
    ]);
  });
});
