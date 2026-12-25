import type { AnaliseComBancasDoProcessoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { fasesComAnalises } from './fases-com-analises';

function analise(
  faseId: string,
  organizadaEmChamadas: boolean,
  etapa: { id: string; nome: string } | null = null,
): AnaliseComBancasDoProcessoDto {
  return {
    fase: { id: faseId, codigo: 'HABILITACAO', nome: 'Habilitação', organizadaEmChamadas },
    etapa,
    unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
    bancaDeclaradaId: `banca-de-${faseId}`,
    rotulo: 'Banca de habilitação',
    categorias: [],
    modalidades: [],
    bancas: [{ bancaId: 'banca-1', numero: 1 }],
  };
}

describe('fasesComAnalises', () => {
  it('reúne numa fase só as análises dela e das etapas, com os nomes das etapas', () => {
    const fases = fasesComAnalises([
      analise('habilitacao', true),
      analise('habilitacao', true, { id: 'etapa-1', nome: 'Análise de documentos' }),
    ]);

    expect(fases).toEqual([
      {
        faseId: 'habilitacao',
        titulo: 'Fase Habilitação',
        nomesDasEtapas: new Map([['etapa-1', 'Análise de documentos']]),
      },
    ]);
  });

  it('deixa de fora a fase que não é organizada em chamadas', () => {
    expect(fasesComAnalises([analise('homologacao', false)])).toEqual([]);
  });
});
