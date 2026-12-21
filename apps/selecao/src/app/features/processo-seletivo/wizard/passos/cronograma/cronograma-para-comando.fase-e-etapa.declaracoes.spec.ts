import { describe, expect, it } from 'vitest';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import {
  ABERTURA,
  CONDICAO,
  DIVISAO,
  etapaCompletaDoServidor,
  faseCompletaDoServidor,
} from '../../shared/cronograma-com-declaracoes.testing';
import { hidratarDraft } from '../../shared/hidratacao';
import { DRAFT, dtoComCronograma } from '../../shared/hidratacao.testing';
import { comoComandoDeEtapa, comoComandoDeFase } from './cronograma-para-comando';

function cronograma(etapa: ProcessoSeletivoDto['etapas'][number] = etapaCompletaDoServidor()) {
  return hidratarDraft(
    DRAFT,
    dtoComCronograma({ cronogramaFases: [faseCompletaDoServidor()], etapas: [etapa] }),
  ).cronograma;
}
const casos = [
  ['público', { condicaoDoPublico: CONDICAO }, { condicaoDoPublico: CONDICAO }],
  ['divisão de votos', { regraDeDivisaoDeVotos: DIVISAO }, { regraDeDivisaoDeVotos: DIVISAO }],
  [
    'fase produtora',
    { vinculosDaPreAnalise: { faseProdutoraChave: 'fase-produtora' } },
    { faseProdutoraChave: 'fase-produtora' },
  ],
  [
    'etapa de pré-análise',
    { vinculosDaPreAnalise: { etapaDePreAnaliseChave: 'conferencia' } },
    { etapaDePreAnaliseChave: 'conferencia' },
  ],
] as const;

describe('declarações da fase e da etapa', () => {
  it.each([undefined, null])(
    'envia público vazio quando a leitura traz %s',
    (condicaoDoPublico) => {
      const etapa = { ...etapaCompletaDoServidor(), condicaoDoPublico };
      expect(comoComandoDeEtapa(cronograma(etapa).etapas[0]).condicaoDoPublico).toEqual([]);
    },
  );
  it('lê a etapa de pré-análise da fase', () => {
    expect(cronograma().fases[0]).toMatchObject({ etapaDePreAnaliseChave: 'conferencia' });
  });
  it('envia a etapa de pré-análise da fase', () => {
    expect(comoComandoDeFase(cronograma().fases[0])).toMatchObject({
      etapaDePreAnaliseChave: 'conferencia',
    });
  });
  it.each(casos)('lê %s da etapa', (_nome, leitura) => {
    expect(cronograma().etapas[0]).toMatchObject(leitura);
  });
  it.each(casos)('envia %s da etapa', (_nome, _leitura, envio) => {
    expect(comoComandoDeEtapa(cronograma().etapas[0])).toMatchObject(envio);
  });
  it('lê a etapa produtora', () => {
    const etapa = etapaCompletaDoServidor();
    const outra = {
      ...etapa,
      identificacao: {
        ...etapa.identificacao,
        faseProdutoraChave: null,
        etapaProdutoraChave: 'produtora',
      },
    };
    expect(cronograma(outra).etapas[0]).toMatchObject({
      vinculosDaPreAnalise: { etapaProdutoraChave: 'produtora' },
    });
  });
  it('envia a etapa produtora', () => {
    const etapa = etapaCompletaDoServidor();
    const outra = {
      ...etapa,
      identificacao: {
        ...etapa.identificacao,
        faseProdutoraChave: null,
        etapaProdutoraChave: 'produtora',
      },
    };
    expect(comoComandoDeEtapa(cronograma(outra).etapas[0])).toMatchObject({
      etapaProdutoraChave: 'produtora',
    });
  });
  it('lê a forma de abertura do recurso da fase', () => {
    expect(cronograma().fases[0].regraRecurso).toMatchObject({
      formaDeAberturaDoRecurso: ABERTURA,
    });
  });
  it('envia a forma de abertura do recurso da fase', () => {
    expect(comoComandoDeFase(cronograma().fases[0]).regraRecurso).toMatchObject({
      formaDeAberturaDoRecurso: ABERTURA,
    });
  });
  it('lê a forma de abertura do recurso da etapa', () => {
    expect(cronograma().etapas[0].recursos[0]).toMatchObject({
      formaDeAberturaDoRecurso: ABERTURA,
    });
  });
  it('envia a forma de abertura do recurso da etapa', () => {
    expect(comoComandoDeEtapa(cronograma().etapas[0]).recursos?.[0]).toMatchObject({
      formaDeAberturaDoRecurso: ABERTURA,
    });
  });
});
