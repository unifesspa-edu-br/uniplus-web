import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { mudancasDasRegrasDeComprovacao } from './regras-de-comprovacao-no-resumo';
import type { NomesDosCadastros } from './situacao-no-arquivo';

const nomes = {
  exigencia: ({ tipoDocumentoCodigo }) => `Documento ${tipoDocumentoCodigo}`,
  unidade: (codigo: string) => codigo,
  rotulos: new Map([['ELIMINA', 'Eliminação do processo']]),
} as Partial<NomesDosCadastros> as NomesDosCadastros;
const documento = (exigenciaChave: string) => ({ forma: 'DOCUMENTO', exigenciaChave });
const com = (...regrasDeComprovacao: object[]) =>
  ({
    formularios: [{ codigo: 'f', grupos: [{ codigo: 'familia', rotulo: 'Pessoas da família' }] }],
    documentosExigidos: {
      exigencias: ['rg', 'cpf', 'cnh'].map((chave) => ({
        chave,
        tipoDocumentoCodigo: chave.toUpperCase(),
      })),
      regrasDeComprovacao,
    },
  }) as unknown as DocumentoDaConfiguracao;
const linhas = (publicado: DocumentoDaConfiguracao, arquivo: DocumentoDaConfiguracao) =>
  mudancasDasRegrasDeComprovacao(publicado, arquivo, nomes)
    .filter(({ itens }) => itens.length)
    .map(({ nome, itens, detalhes }) => ({
      nome,
      itens,
      documentos: detalhes?.flat().flatMap((detalhe) => detalhe.itens),
    }));

const opcoes = {
  forma: 'QUANTIDADE_MINIMA_DE_ITENS',
  quantidadeMinima: 1,
  itens: [documento('rg'), documento('cnh')],
};

describe('mudancasDasRegrasDeComprovacao', () => {
  it('mostra uma linha por regra incluída, com a forma e os documentos pelo nome', () => {
    const daFamilia = {
      forma: 'TODOS_OS_ITENS',
      grupoDoFormularioParaRepeticao: 'familia',
      itens: [documento('cpf')],
    };
    const arquivo = com(
      { forma: 'TODOS_OS_ITENS', itens: [documento('cpf'), opcoes, daFamilia] },
      documento('cnh'),
      { ...opcoes, consequenciaDoDescumprimento: 'ELIMINA' },
    );

    expect(linhas(com(), arquivo)).toEqual([
      {
        nome: 'Incluídas',
        itens: [
          'Todos os 3 itens',
          'Documento CNH',
          'Basta 1 entre 2 alternativas; se faltar: Eliminação do processo',
        ],
        documentos: [
          'Documento CPF',
          'Basta 1 entre 2 alternativas (Documento RG; Documento CNH)',
          'Um documento; um por ocorrência de “Pessoas da família” (Documento CPF)',
          'Documento RG',
          'Documento CNH',
        ],
      },
    ]);
  });

  it('distingue a regra retirada da que continua com outros dados', () => {
    const conjunto = { forma: 'TODOS_OS_ITENS', itens: [documento('rg'), documento('cpf')] };
    const comBaseLegal = { ...conjunto, basesLegais: [{ referencia: 'Lei de exemplo' }] };

    expect(linhas(com(conjunto, opcoes), com(comBaseLegal))).toEqual([
      {
        nome: 'Retiradas',
        itens: ['Basta 1 entre 2 alternativas'],
        documentos: ['Documento RG', 'Documento CNH'],
      },
      {
        nome: 'Alteradas em outros dados',
        itens: ['Conjunto de 2 documentos'],
        documentos: ['Documento RG', 'Documento CPF'],
      },
    ]);
  });

  it('diz só que a ordem muda quando as mesmas regras vêm em outra ordem', () => {
    expect(linhas(com(opcoes, documento('rg')), com(documento('rg'), opcoes))).toEqual([
      {
        nome: 'Mudança de ordem',
        itens: ['A ordem das regras de comprovação muda'],
        documentos: [
          'Basta 1 entre 2 alternativas',
          'Documento RG',
          'Documento RG',
          'Basta 1 entre 2 alternativas',
        ],
      },
    ]);
  });

  describe('entre regras que a tela escreve do mesmo modo', () => {
    const dosDados = (referencia: string, regra: object = opcoes) => ({
      ...regra,
      basesLegais: [{ referencia }],
    });
    const [a, b] = [dosDados('Lei A'), dosDados('Lei B')];
    const nome = 'Basta 1 entre 2 alternativas';
    const naPosicao = (posicao: number) => `${nome} (posição ${posicao} na versão publicada)`;
    const situacoes = (publicado: object[], arquivo: object[]) =>
      linhas(com(...publicado), com(...arquivo)).map(({ nome: situacao, itens }) => [
        situacao,
        itens.length,
      ]);

    it('mostra a troca de lugar', () => {
      expect(linhas(com(a, b), com(b, a))).toEqual([
        {
          nome: 'Mudança de ordem',
          itens: ['A ordem das regras de comprovação muda'],
          documentos: [naPosicao(1), naPosicao(2), naPosicao(2), naPosicao(1)],
        },
      ]);
    });

    it('mostra a troca quando uma delas também muda por dentro', () => {
      expect(situacoes([a, b], [dosDados('Lei C'), a])).toEqual([
        ['Alteradas em outros dados', 1],
        ['Mudança de ordem', 1],
      ]);
    });

    it('conta as repetições: a que sobra entra ou sai', () => {
      expect(situacoes([a, a], [a, a, a])).toEqual([['Incluídas', 1]]);
      expect(situacoes([a, a, b], [a, b])).toEqual([['Retiradas', 1]]);
      expect(situacoes([a], [dosDados('Lei C'), dosDados('Lei D')])).toEqual([
        ['Incluídas', 1],
        ['Alteradas em outros dados', 1],
      ]);
    });

    it.each([
      ['na regra', (itens: object[]) => ({ ...opcoes, itens })],
      [
        'em uma regra que ela contém',
        (itens: object[]) => ({ ...opcoes, itens: [documento('cpf'), { ...opcoes, itens }] }),
      ],
    ])('avisa a troca dos itens reunidos %s', (_, reune) => {
      const [x, y] = ['Lei A', 'Lei B'].map((lei) => dosDados(lei, documento('rg')));
      const mudancas = mudancasDasRegrasDeComprovacao(
        com(reune([x, y])),
        com(reune([y, x])),
        nomes,
      );
      const [alteradas, ...outras] = mudancas.filter(({ itens }) => itens.length);

      expect(outras).toEqual([]);
      expect(alteradas.nome).toBe('Alteradas em outros dados');
      expect(alteradas.detalhes?.[0][0]).toEqual({ texto: 'A ordem do que a regra reúne muda' });
    });
  });

  it('mostra a troca entre regras dos mesmos documentos com quantidades mínimas diferentes', () => {
    const [uma, duas] = [opcoes, { ...opcoes, quantidadeMinima: 2 }];

    expect(linhas(com(uma, duas), com(duas, uma))[0]).toEqual({
      nome: 'Mudança de ordem',
      itens: ['A ordem das regras de comprovação muda'],
      documentos: [
        'Basta 1 entre 2 alternativas',
        '2 entre 2 alternativas',
        '2 entre 2 alternativas',
        'Basta 1 entre 2 alternativas',
      ],
    });
  });

  it('avisa o documento e o grupo que o arquivo não traz', () => {
    const regra = { ...documento('sumiu'), grupoDoFormularioParaRepeticao: 'sumiu' };

    expect(linhas(com(), com(regra))[0].itens).toEqual([
      'Documento que não está no arquivo; um por ocorrência de grupo do formulário',
    ]);
  });
});
