import type { AnaliseComBancasDoProcessoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { gruposDeBancas } from './bancas-do-processo';
import {
  analisesDoProcesso,
  BANCA_DA_ETAPA,
  BANCA_DA_FASE,
  ETAPA,
  FASE,
  PROCESSO,
} from './bancas.testing';

const grupos = (analises = analisesDoProcesso().analises) => gruposDeBancas(PROCESSO, analises);

function daFase(
  campos: Partial<AnaliseComBancasDoProcessoDto> = {},
): AnaliseComBancasDoProcessoDto {
  return { ...analisesDoProcesso().analises[0], ...campos };
}

const nomes = (analises: readonly AnaliseComBancasDoProcessoDto[]) =>
  grupos(analises).flatMap((grupo) => grupo.bancas.map((banca) => banca.nome));

describe('gruposDeBancas', () => {
  it('agrupa a banca da fase e a da etapa, com a unidade que cuida de cada uma', () => {
    const [fase, etapa] = analisesDoProcesso().analises;
    const outraUnidade = { ...etapa, unidade: { sigla: 'CGA', nome: 'Coordenação Acadêmica' } };

    expect(grupos([fase, outraUnidade]).map(({ titulo, unidade }) => [titulo, unidade])).toEqual([
      ['Fase Homologação das inscrições', 'CEPS — Centro de Processos Seletivos'],
      [
        'Etapa Análise de documentos da fase Homologação das inscrições',
        'CGA — Coordenação Acadêmica',
      ],
    ]);
  });

  it('dá a cada banca o lugar que a API pede, com a etapa só na banca da etapa', () => {
    const [fase, etapa] = grupos();

    expect(fase.bancas[0].local).toEqual({
      processoId: PROCESSO,
      faseId: FASE,
      etapaId: null,
      bancaId: BANCA_DA_FASE,
    });
    expect(etapa.bancas[0].local).toEqual({
      processoId: PROCESSO,
      faseId: FASE,
      etapaId: ETAPA,
      bancaId: BANCA_DA_ETAPA,
    });
  });

  it('mostra o recorte das categorias que cada banca julga', () => {
    const [fase, etapa] = grupos();

    expect(fase.bancas[0].recorte).toEqual(['RENDA', 'ETNICO_RACIAL']);
    expect(etapa.bancas[0].recorte).toEqual([]);
  });

  it('numera as bancas só quando a análise tem mais de uma', () => {
    const duas = daFase({
      bancas: [
        { bancaId: 'b1', numero: 1 },
        { bancaId: 'b2', numero: 2 },
      ],
    });

    expect(nomes([duas])).toEqual([
      'Banca de homologação das inscrições 1',
      'Banca de homologação das inscrições 2',
    ]);
    expect(nomes([daFase()])).toEqual(['Banca de homologação das inscrições']);
  });

  it('distingue pelas modalidades as análises de mesmo nome no mesmo lugar', () => {
    const analises = [
      daFase({ modalidades: ['LB_PPI', 'LI_PPI'] }),
      daFase({ bancaDeclaradaId: 'outra', modalidades: ['LB_Q'] }),
    ];

    expect(nomes(analises)).toEqual([
      'Banca de homologação das inscrições — modalidades LB_PPI, LI_PPI',
      'Banca de homologação das inscrições — modalidades LB_Q',
    ]);
    expect(grupos(analises)).toHaveLength(1);
  });

  it('não cria grupo sem análise', () => {
    expect(grupos([])).toEqual([]);
  });
});
