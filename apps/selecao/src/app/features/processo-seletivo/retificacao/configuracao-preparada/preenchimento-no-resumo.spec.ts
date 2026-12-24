import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { mudancasDoPreenchimento } from './preenchimento-no-resumo';
import type { NomesDosCadastros } from './situacao-no-arquivo';

const nomes = {
  regra: ({ codigo, versao }) => `Regra ${codigo}, versão ${versao}`,
  unidade: (codigo: string) => codigo,
  rotulos: new Map([
    ['A', 'Ampla'],
    ['B', 'Escola pública'],
    ['C', 'Pessoa com deficiência'],
  ]),
} as Partial<NomesDosCadastros> as NomesDosCadastros;

const regra = (codigo: string, versao = '1') => ({ codigo, versao });
const comoDocumento = (partes: object) => partes as DocumentoDaConfiguracao;
const formaAntiga = comoDocumento({
  ordemDeRemanejamento: {
    regra: regra('ANTIGA'),
    destinoFinalCodigo: 'A',
    destinos: [
      { modalidadeOrigemCodigo: 'B', modalidadeDestinoCodigo: 'D' },
      { modalidadeOrigemCodigo: 'D', modalidadeDestinoCodigo: 'B' },
      { modalidadeOrigemCodigo: 'D', modalidadeDestinoCodigo: 'A' },
    ],
  },
});
const comQuadro = (quadro: Record<string, string[] | undefined>, outros = {}) =>
  comoDocumento({
    preenchimentoDasVagas: {
      quadroDeRemanejamento: Object.entries(quadro).map(([modalidadeCodigo, destinos]) => ({
        modalidadeCodigo,
        destinos,
      })),
      ...outros,
    },
  });
const linhas = (publicado: DocumentoDaConfiguracao, arquivo: DocumentoDaConfiguracao) =>
  Object.fromEntries(
    mudancasDoPreenchimento(publicado, arquivo, nomes).map(({ nome, itens }) => [nome, itens]),
  );

describe('mudancasDoPreenchimento', () => {
  it('mostra só a modalidade que ganha destino em relação à forma antiga', () => {
    const arquivo = comQuadro({ A: undefined, B: ['D', 'A'], C: ['A'], D: ['B', 'A'] });

    expect(linhas(formaAntiga, arquivo)['Modalidades que mudam de destino']).toEqual([
      'C — Pessoa com deficiência: antes, sem destino; agora, A — Ampla',
    ]);
  });

  it('numera os destinos quando há mais de um e mostra a troca da ordem e a retirada', () => {
    const publicado = comQuadro({ B: ['A', 'C'], C: ['A'] });
    const arquivo = comQuadro({ B: ['C', 'A'] });

    expect(linhas(publicado, arquivo)).toEqual({
      'Modalidades que mudam de destino': [
        'B — Escola pública: antes, 1º A — Ampla; 2º C — Pessoa com deficiência; agora, 1º C — Pessoa com deficiência; 2º A — Ampla',
        'C — Pessoa com deficiência: antes, A — Ampla; agora, sem destino',
      ],
    });
  });

  it('mostra as três regras com antes e agora, lendo a do remanejamento na forma antiga', () => {
    const arquivo = comQuadro(
      { B: ['D', 'A'], D: ['B', 'A'] },
      {
        regraDeOcupacao: regra('OCUPACAO', '2'),
        regraDoQuadroDeRemanejamento: regra('QUADRO'),
        regraDoMomentoDoRemanejamento: regra('MOMENTO'),
      },
    );

    expect(linhas(formaAntiga, arquivo)).toEqual({
      'Regras que mudam': [
        'Regra de ocupação das vagas: antes, não informada; agora, Regra OCUPACAO, versão 2',
        'Regra do remanejamento das vagas: antes, Regra ANTIGA, versão 1; agora, Regra QUADRO, versão 1',
        'Momento do remanejamento: antes, não informada; agora, Regra MOMENTO, versão 1',
      ],
    });
  });

  it('não escreve nada sem mudança nem quando o arquivo não traz a parte', () => {
    const publicado = comQuadro({ B: ['A'] }, { regraDeOcupacao: regra('OCUPACAO') });

    expect(linhas(publicado, structuredClone(publicado))).toEqual({});
    expect(linhas(publicado, comoDocumento({}))).toEqual({});
  });

  it('diz que a ordem de ocupação sai quando o arquivo não a informa', () => {
    const publicado = comQuadro({}, { ordemDeOcupacao: ['A', 'B'] });

    expect(linhas(publicado, comQuadro({}))).toEqual({
      'Regras que mudam': ['A ordem de ocupação das vagas sai'],
    });
  });
});
