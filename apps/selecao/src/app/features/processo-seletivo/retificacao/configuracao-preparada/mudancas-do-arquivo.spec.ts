import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { mudancasDoArquivo, type NomesDosCadastros } from './mudancas-do-arquivo';

const cabecalho = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 };
const nomes: NomesDosCadastros = {
  exigencia: ({ tipoDocumentoCodigo }) => `Documento ${tipoDocumentoCodigo}`,
  banca: (banca) => `Banca ${banca?.tipoBancaCodigo}`,
};
const fase = (chave: string, tipoFaseNome?: string, bancas: readonly object[] = []) => ({
  chave,
  tipoFaseNome,
  bancasRequeridas: bancas,
});
const banca = (chave: string, tipoBancaCodigo: string) => ({ chave, tipoBancaCodigo });
const exigencia = (chave: string, dados: object = {}) => ({
  chave,
  tipoDocumentoCodigo: chave.toUpperCase(),
  ...dados,
});
const publicado = {
  ...cabecalho,
  cronograma: {
    fases: [
      fase('inscricao', 'Inscrição'),
      fase('conferencia', 'Conferência', [banca('banca-antiga', 'CONFERENCIA')]),
      fase('classificacao', 'Classificação'),
    ],
  },
  etapas: [
    { chave: 'nota', nome: 'Nota da prova', faseChave: 'classificacao' },
    { chave: 'entrevista', nome: 'Entrevista', faseChave: 'classificacao' },
  ],
  formularios: [
    { codigo: 'INSCRICAO', titulo: 'Formulário de inscrição', paginas: [{ codigo: 'P1' }] },
    { codigo: 'ANTIGO', titulo: 'Formulário antigo' },
    { codigo: 'IGUAL', titulo: 'Formulário igual', itens: [{ ordem: 1, confirmar: false }] },
  ],
  documentosExigidos: {
    exigencias: [
      exigencia('rg', { obrigatorio: true, tipoDocumentoNome: 'RG', tamanhoMaximoBytes: 1000 }),
      exigencia('cpf', { obrigatorio: true }),
      exigencia('foto', { obrigatorio: true }),
    ],
  },
} as unknown as DocumentoDaConfiguracao;
const arquivo = {
  ...cabecalho,
  cronograma: {
    fases: [
      fase('inscricao', 'Inscrição'),
      fase('classificacao', 'Classificação'),
      fase('habilitacao', 'Habilitação', [banca('banca-recurso', 'RECURSO')]),
      fase('sem-nome', 'sem nome no catálogo'),
    ],
  },
  etapas: [
    { chave: 'nota', nome: 'Nota da prova', faseChave: 'habilitacao' },
    {
      chave: 'documental',
      nome: 'Análise documental',
      faseChave: 'habilitacao',
      bancas: [banca('b1', 'DOCUMENTAL'), banca('b2', 'DOCUMENTAL'), banca('b3', 'RENDA')],
    },
  ],
  formularios: [
    { codigo: 'INSCRICAO', titulo: 'Formulário de inscrição', paginas: [{ codigo: 'P2' }] },
    { codigo: 'IGUAL', titulo: 'Formulário igual', itens: [{ ordem: 1, exibicao: null }] },
    { codigo: 'NOVO', titulo: 'Formulário novo' },
  ],
  documentosExigidos: {
    exigencias: [
      exigencia('foto', { obrigatorio: false }),
      exigencia('rg', { obrigatorio: true }),
      exigencia('laudo'),
    ],
  },
} as unknown as DocumentoDaConfiguracao;

function resumo(antes: DocumentoDaConfiguracao, depois: DocumentoDaConfiguracao) {
  return Object.fromEntries(
    mudancasDoArquivo(antes, depois, nomes).map(({ nome, situacoes }) => [
      nome,
      Object.fromEntries(situacoes.map((situacao) => [situacao.nome, situacao.itens])),
    ]),
  );
}

describe('mudancasDoArquivo', () => {
  it('lista pelo nome o que entra, o que sai e o que muda', () => {
    expect(resumo(publicado, arquivo)).toEqual({
      Fases: {
        Incluídas: ['Habilitação', 'Fase sem nome no catálogo'],
        Retiradas: ['Conferência'],
      },
      Etapas: {
        Incluídas: ['Análise documental — fase Habilitação'],
        Retiradas: ['Entrevista — fase Classificação'],
        'Mudam de fase': ['Nota da prova: passa da fase Classificação para a fase Habilitação'],
      },
      Formulários: {
        Incluídos: ['Formulário novo'],
        Retirados: ['Formulário antigo'],
        Alterados: ['Formulário de inscrição'],
      },
      'Documentos exigidos': {
        Incluídos: ['Documento LAUDO'],
        Retirados: ['Documento CPF'],
        Alterados: ['Documento FOTO'],
      },
      Bancas: {
        Incluídas: [
          'Banca RECURSO, fase Habilitação',
          'Banca DOCUMENTAL, etapa Análise documental: 2 incluídas',
          'Banca RENDA, etapa Análise documental',
        ],
        Retiradas: ['Banca CONFERENCIA, fase Conferência'],
      },
    });
  });

  it('conta cada banca no total, mesmo quando várias saem na mesma linha', () => {
    const bancas = mudancasDoArquivo(publicado, arquivo, nomes).find(
      ({ nome }) => nome === 'Bancas',
    );
    expect(bancas?.situacoes.map(({ total }) => total)).toEqual([4, 1]);
  });

  it('cita a fase de cada lado quando a banca sai de uma fase e entra em outra', () => {
    const base = cabecalho as unknown as DocumentoDaConfiguracao;
    const com = (...fases: object[]) =>
      ({ ...base, cronograma: { fases } }) as unknown as DocumentoDaConfiguracao;
    const antes = com(fase('c', 'Classificação', [banca('antiga', 'IMPORTACAO')]));
    const depois = com(
      fase('i', 'Importação das notas', [banca('nova', 'IMPORTACAO')]),
      fase('c', 'Classificação'),
    );
    expect(resumo(antes, depois)['Bancas']).toEqual({
      Incluídas: ['Banca IMPORTACAO, fase Importação das notas'],
      Retiradas: ['Banca IMPORTACAO, fase Classificação'],
    });
  });

  it('não dá por alterado o item em que a API só acrescentou o texto do operador', () => {
    const condicao = { codigoDoDado: 'MODALIDADE', operador: 'ALGUM_DE', valor: ['A', 'B'] };
    const gravada = { ...condicao, valor: ['B', 'A'], operadorRotulo: 'é um de' };
    const com = (condicaoDoItem: object) =>
      ({
        ...cabecalho,
        formularios: [{ codigo: 'F', paginas: [{ codigo: 'P', exibicao: [[condicaoDoItem]] }] }],
        documentosExigidos: { exigencias: [exigencia('rg', { condicoes: [[condicaoDoItem]] })] },
      }) as unknown as DocumentoDaConfiguracao;
    expect(resumo(com(gravada), com(condicao))).toEqual({});
  });

  it('mostra o tamanho máximo que o arquivo mudou', () => {
    const comTamanho = {
      ...cabecalho,
      documentosExigidos: {
        exigencias: [exigencia('rg', { obrigatorio: true, tamanhoMaximoBytes: 2000 })],
      },
    } as unknown as DocumentoDaConfiguracao;
    expect(resumo(publicado, comTamanho)['Documentos exigidos']['Alterados']).toEqual([
      'Documento RG',
    ]);
  });

  it('fica vazio quando o arquivo é igual à versão publicada ou os dois não têm partes', () => {
    expect(resumo(publicado, structuredClone(publicado))).toEqual({});
    const vazio = cabecalho as unknown as DocumentoDaConfiguracao;
    expect(resumo(vazio, vazio)).toEqual({});
  });
});
