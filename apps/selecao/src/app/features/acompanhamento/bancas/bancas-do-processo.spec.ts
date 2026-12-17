import { describe, expect, it } from 'vitest';

import { gruposDeBancas } from './bancas-do-processo';
import {
  BANCA_DA_ETAPA,
  BANCA_DA_FASE,
  ETAPA,
  FASE,
  PROCESSO,
  processoComBancas,
} from './bancas.testing';

const nomeDaFase = (codigo: string): string =>
  codigo === 'HOMOLOGACAO_INSCRICOES' ? 'Homologação das inscrições' : codigo;

describe('gruposDeBancas', () => {
  it('agrupa a banca da fase e a da etapa, com a unidade responsável pela fase', () => {
    const grupos = gruposDeBancas(processoComBancas(), nomeDaFase);

    expect(grupos.map((grupo) => grupo.titulo)).toEqual([
      'Fase Homologação das inscrições',
      'Etapa Análise de documentos da fase Homologação das inscrições',
    ]);
    expect(grupos.map((grupo) => grupo.unidade)).toEqual([
      'CEPS — Centro de Processos Seletivos',
      'CEPS — Centro de Processos Seletivos',
    ]);
  });

  it('dá a cada banca o lugar que a API pede, com a etapa só na banca da etapa', () => {
    const [daFase, daEtapa] = gruposDeBancas(processoComBancas(), nomeDaFase);

    expect(daFase.bancas[0].local).toEqual({
      processoId: PROCESSO,
      faseId: FASE,
      etapaId: null,
      bancaId: BANCA_DA_FASE,
    });
    expect(daEtapa.bancas[0].local).toEqual({
      processoId: PROCESSO,
      faseId: FASE,
      etapaId: ETAPA,
      bancaId: BANCA_DA_ETAPA,
    });
  });

  it('mostra o recorte de competência só na banca da fase', () => {
    const [daFase, daEtapa] = gruposDeBancas(processoComBancas(), nomeDaFase);

    expect(daFase.bancas[0].recorte).toEqual(['RENDA', 'ETNICO_RACIAL']);
    expect(daEtapa.bancas[0].recorte).toEqual([]);
  });

  it('usa o código quando o nome da fase não é conhecido', () => {
    const [daFase] = gruposDeBancas(processoComBancas(), (codigo) => codigo);

    expect(daFase.titulo).toBe('Fase HOMOLOGACAO_INSCRICOES');
  });

  it('deixa de fora a etapa sem fase conhecida, que a API não consegue servir', () => {
    const processo = processoComBancas();
    const semFase = {
      ...processo,
      etapas: [
        {
          ...processo.etapas[0],
          identificacao: { ...processo.etapas[0].identificacao, faseCodigo: null },
        },
      ],
    } as ReturnType<typeof processoComBancas>;

    expect(gruposDeBancas(semFase, nomeDaFase).map((grupo) => grupo.chave)).toEqual([
      `fase-${FASE}`,
    ]);
  });

  it('não lista fase nem etapa sem banca', () => {
    const processo = processoComBancas();
    const semBancas = {
      ...processo,
      cronogramaFases: [{ ...processo.cronogramaFases[0], bancasRequeridas: [] }],
      etapas: [{ ...processo.etapas[0], bancas: [] }],
    } as ReturnType<typeof processoComBancas>;

    expect(gruposDeBancas(semBancas, nomeDaFase)).toEqual([]);
  });
});
