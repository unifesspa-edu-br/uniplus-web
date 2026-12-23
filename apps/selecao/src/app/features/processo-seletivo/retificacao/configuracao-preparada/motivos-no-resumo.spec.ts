import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { mudancasDosMotivos } from './motivos-no-resumo';

const motivo = (codigo: string, dados: object = {}) => ({
  codigo,
  descricao: `Motivo ${codigo}`,
  etapaChave: 'e',
  tipoDeDecisaoCodigo: 'T',
  ...dados,
});
const com = (...motivosDeDecisao: object[]) =>
  ({
    cronograma: { fases: [{ chave: 'f', tipoFaseNome: 'Habilitação' }] },
    etapas: [{ chave: 'e', nome: 'Análise', faseChave: 'f' }],
    motivosDeDecisao,
  }) as unknown as DocumentoDaConfiguracao;
const linhas = (publicado: DocumentoDaConfiguracao, arquivo: DocumentoDaConfiguracao) =>
  mudancasDosMotivos(publicado, arquivo).filter(({ itens }) => itens.length);

describe('mudancasDosMotivos', () => {
  it('reúne os motivos incluídos e os retirados, com o nome e o lugar de cada um', () => {
    const daFase = motivo('C', { etapaChave: undefined, faseChave: 'f' });

    expect(linhas(com(motivo('A')), com(motivo('B'), daFase))).toEqual([
      {
        nome: 'Motivos de decisão incluídos',
        itens: ['“Motivo B”, etapa Análise', '“Motivo C”, fase Habilitação'],
        total: 2,
      },
      { nome: 'Motivos de decisão retirados', itens: ['“Motivo A”, etapa Análise'], total: 1 },
    ]);
  });

  it('diz o que muda no motivo que continua', () => {
    const [antes, depois] = [motivo('A'), motivo('A', { justificativaDaInclusao: 'Lei nova' })];

    expect(linhas(com(antes), com(depois))).toEqual([
      {
        nome: 'Motivos de decisão alterados',
        itens: ['“Motivo A”, etapa Análise'],
        detalhes: [
          [{ texto: 'Justificativa da inclusão: antes, sem justificativa; agora, “Lei nova”' }],
        ],
        total: 1,
      },
    ]);
  });

  it('não escreve nada quando só a ordem ou o que a API devolve muda', () => {
    const [a, b] = [motivo('A'), motivo('B')];
    expect(linhas(com(a, b), com({ ...b, descricao: 'Outro nome' }, a))).toEqual([]);
  });
});
