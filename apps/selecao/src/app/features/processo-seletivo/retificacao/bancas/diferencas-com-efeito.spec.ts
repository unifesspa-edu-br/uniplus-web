import { describe, expect, it } from 'vitest';
import type { CampoAlterado, DiferencaDasBancas } from './diferencas-das-bancas';
import { diferencasComEfeito } from './diferencas-com-efeito';

const ordemDasModalidades = {
  campo: 'modalidadesDaConvocacao',
  antes: ['A', 'B'],
  depois: ['B', 'A'],
} as unknown as CampoAlterado;
const modalidadeRetirada = { ...ordemDasModalidades, depois: ['A'] } as CampoAlterado;
const alterada = (campos: readonly CampoAlterado[], dados: Partial<DiferencaDasBancas> = {}) =>
  ({
    parte: { tipo: 'etapa', nome: 'Análise' },
    estado: 'alterada',
    campos,
    ...dados,
  }) as DiferencaDasBancas;

describe('diferencasComEfeito', () => {
  it('tira a diferença que só troca a ordem das modalidades', () => {
    expect(diferencasComEfeito([alterada([ordemDasModalidades])])).toEqual([]);
  });

  it('mantém os outros campos da diferença que também troca a ordem das modalidades', () => {
    const outro = { campo: 'tipo', antes: 'X', depois: 'Y' } as unknown as CampoAlterado;
    const [diferenca] = diferencasComEfeito([alterada([ordemDasModalidades, outro])]);
    expect(diferenca.campos).toEqual([outro]);
  });

  it('mantém a retirada de uma modalidade e a diferença sem campos', () => {
    const diferencas = [alterada([modalidadeRetirada]), alterada([], { estado: 'incluida' })];
    expect(diferencasComEfeito(diferencas)).toEqual(diferencas);
  });

  it('tira a diferença marcada como sem efeito', () => {
    expect(diferencasComEfeito([alterada([], { semEfeito: true })])).toEqual([]);
  });
});
