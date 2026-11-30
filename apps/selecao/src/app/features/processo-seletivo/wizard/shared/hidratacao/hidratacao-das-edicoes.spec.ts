import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { classificacaoDe } from './hidratacao-da-classificacao';

describe('hidratação das edições', () => {
  it.each([2, null])('preserva opções e máximo %s mesmo sem classificação', (maximo) => {
    const dto = {
      classificacao: null,
      opcoesDosDados: [
        {
          dadoCodigo: 'EDICOES_DO_ENEM',
          quantidadeMinimaDeEscolhas: 1,
          quantidadeMaximaDeEscolhas: maximo,
          opcoes: [
            { codigo: '2026', rotulo: 'ENEM 2026' },
            { codigo: '2024', rotulo: 'ENEM 2024' },
          ],
        },
      ],
    } as unknown as ProcessoSeletivoDto;
    expect(classificacaoDe(dto)).toMatchObject({
      edicoesEnem: ['2026', '2024'],
      quantidadeMaximaDeEdicoesEnem: maximo,
    });
  });
  it('trata a ausência do dado como lista vazia e máximo nulo', () => {
    const dto = { classificacao: null, opcoesDosDados: [] } as unknown as ProcessoSeletivoDto;
    expect(classificacaoDe(dto)).toMatchObject({
      edicoesEnem: [],
      quantidadeMaximaDeEdicoesEnem: null,
    });
  });
});
