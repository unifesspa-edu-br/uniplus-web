import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { mudancasDoArquivo } from './mudancas-do-arquivo';
import type { NomesDosCadastros } from './situacao-no-arquivo';

const nomes: NomesDosCadastros = {
  exigencia: ({ tipoDocumentoCodigo }) => `${tipoDocumentoCodigo}`,
  banca: (banca) => `Banca ${banca?.tipoBancaCodigo}`,
  regra: ({ codigo }) => `${codigo}`,
  unidade: (codigo: string) => codigo,
  rotulos: new Map(),
};
type Itens = readonly (string | readonly [chave: string, nome: string])[];
const chaveENome = (item: Itens[number]) => (typeof item === 'string' ? [item, item] : item);
const fases = (...itens: Itens) => ({
  cronograma: {
    fases: itens.map(chaveENome).map(([chave, tipoFaseNome]) => ({ chave, tipoFaseNome })),
  },
});
const etapas = (...itens: Itens) => ({
  ...fases('F'),
  etapas: itens.map(chaveENome).map(([chave, nome]) => ({ chave, nome, faseChave: 'F' })),
});
const formularios = (...itens: Itens) => ({
  formularios: itens.map(chaveENome).map(([codigo, titulo]) => ({ codigo, titulo })),
});
const banca = (chave: string, tipoBancaCodigo = 'X') => ({ chave, tipoBancaCodigo });
const comBancas = (...bancas: object[]) => ({
  ...fases('F'),
  etapas: [{ chave: 'e', nome: 'Análise', faseChave: 'F', bancas }],
});
const documento = (exigenciaChave: string) => ({ forma: 'DOCUMENTO', exigenciaChave });
const conjunto = (...chaves: string[]) => ({
  forma: 'TODOS_OS_ITENS',
  itens: chaves.map(documento),
});
const regras = (...regrasDeComprovacao: object[]) => ({
  documentosExigidos: {
    exigencias: ['RG', 'CPF', 'CNH'].map((chave) => ({ chave, tipoDocumentoCodigo: chave })),
    regrasDeComprovacao,
  },
});

function daSituacao(publicado: object, arquivo: object, situacao: string) {
  const mudancas = mudancasDoArquivo(
    publicado as DocumentoDaConfiguracao,
    arquivo as DocumentoDaConfiguracao,
    nomes,
  );
  return mudancas.flatMap(({ situacoes }) => situacoes.filter(({ nome }) => nome === situacao));
}
const ordem = (publicado: object, arquivo: object) =>
  daSituacao(publicado, arquivo, 'Mudança de ordem').flatMap(({ itens }) => itens);

describe('Mudança de ordem no resumo do arquivo', () => {
  it.each([
    ['das etapas', etapas],
    ['das fases', fases],
    ['dos formulários', formularios],
  ])('mostra a ordem %s antes e agora', (itens, com) => {
    expect(ordem(com('A', 'B', 'C'), com('B', 'A', 'C'))).toEqual([
      `A ordem ${itens} muda: antes, A, B, C; agora, B, A, C`,
    ]);
  });

  it.each([
    ['inclui no começo', ['nova', 'A', 'B', 'C']],
    ['inclui no meio', ['A', 'nova', 'B', 'C']],
    ['retira a primeira', ['B', 'C']],
    ['troca uma por outra', ['A', 'nova', 'C']],
  ])('não fala em ordem quando o arquivo só %s', (_, depois) => {
    expect(ordem(etapas('A', 'B', 'C'), etapas(...depois))).toEqual([]);
    expect(ordem(fases('A', 'B', 'C'), fases(...depois))).toEqual([]);
    expect(ordem(formularios('A', 'B', 'C'), formularios(...depois))).toEqual([]);
  });

  it('compara só as que continuam quando também há incluída e retirada', () => {
    expect(ordem(etapas('A', 'B', 'C'), etapas('C', 'nova', 'A'))).toEqual([
      'A ordem das etapas muda: antes, A, C; agora, C, A',
    ]);
  });

  it('distingue pelo lugar de antes as etapas com o mesmo nome', () => {
    const [a, b] = [['a', 'Análise'] as const, ['b', 'Análise'] as const];

    expect(ordem(etapas('Nota', a, b), etapas('Nota', b, a))).toEqual([
      'A ordem das etapas muda: antes, Nota, Análise (posição 2 na versão publicada), Análise (posição 3 na versão publicada); agora, Nota, Análise (posição 3 na versão publicada), Análise (posição 2 na versão publicada)',
    ]);
  });

  it('escreve em cada lado o nome que o item tem nele', () => {
    const [antiga, nova] = [['a', 'Prova'] as const, ['a', 'Prova escrita'] as const];

    expect(ordem(etapas(antiga, 'B'), etapas('B', nova))).toEqual([
      'A ordem das etapas muda: antes, Prova, B; agora, B, Prova escrita',
    ]);
  });

  it('distingue pelo lugar de antes o nome que passa de uma etapa para outra', () => {
    const publicado = etapas(['a', 'Prova'], ['b', 'Entrevista']);
    const arquivo = etapas(['b', 'Prova'], ['a', 'Entrevista']);

    expect(ordem(publicado, arquivo)).toEqual([
      'A ordem das etapas muda: antes, Prova (posição 1 na versão publicada), Entrevista (posição 2 na versão publicada); agora, Prova (posição 2 na versão publicada), Entrevista (posição 1 na versão publicada)',
    ]);
  });

  it('numera os nomes quando algum tem vírgula', () => {
    const recurso = ['r', 'Recurso, 1ª instância'] as const;

    expect(ordem(formularios('A', recurso), formularios(recurso, 'A'))).toEqual([
      'A ordem dos formulários muda: antes, 1º A; 2º Recurso, 1ª instância; agora, 1º Recurso, 1ª instância; 2º A',
    ]);
  });

  it('mostra a troca entre bancas do mesmo tipo, que recebem o número pela posição', () => {
    const [b1, b2, b3] = ['b1', 'b2', 'b3'].map((chave) => banca(chave));

    expect(ordem(comBancas(b1, b2, b3), comBancas(b3, b1, b2))).toEqual([
      'Banca X, etapa Análise: a ordem das bancas muda: antes, 1ª, 2ª, 3ª; agora, 3ª, 1ª, 2ª',
    ]);
    expect(ordem(comBancas(b1, banca('r', 'R')), comBancas(banca('r', 'R'), b1))).toEqual([]);
    expect(ordem(comBancas(b1, b2), comBancas(banca('nova'), b2))).toEqual([]);
  });

  it('mostra em duas listas a ordem das regras de comprovação que continuam', () => {
    const [situacao] = daSituacao(
      regras(documento('RG'), documento('CPF')),
      regras(documento('CPF'), documento('CNH'), documento('RG')),
      'Mudança de ordem',
    );

    expect(situacao.itens).toEqual(['A ordem das regras de comprovação muda']);
    expect(situacao.detalhes).toEqual([
      [
        { texto: 'Antes', itens: ['RG', 'CPF'] },
        { texto: 'Agora', itens: ['CPF', 'RG'] },
      ],
    ]);
  });

  it('avisa a troca de ordem dentro da regra de comprovação', () => {
    const [publicado, arquivo] = [regras(conjunto('RG', 'CPF')), regras(conjunto('CPF', 'RG'))];
    const [situacao] = daSituacao(publicado, arquivo, 'Alteradas em outros dados');

    expect(situacao.detalhes?.[0]).toEqual([
      { texto: 'A ordem do que a regra reúne muda' },
      { texto: 'O que a regra reúne: 2', itens: ['CPF', 'RG'] },
    ]);
    expect(ordem(publicado, arquivo)).toEqual([]);
  });
});
