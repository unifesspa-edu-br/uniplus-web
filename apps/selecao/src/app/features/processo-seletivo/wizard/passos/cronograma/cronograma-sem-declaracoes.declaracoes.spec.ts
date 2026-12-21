import { describe, expect, it } from 'vitest';

import { etapaDoServidor, faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import {
  etapaCompletaDoServidor,
  faseCompletaDoServidor,
} from '../../shared/cronograma-com-declaracoes.testing';
import type { FaseDoCronograma, EtapaPontuada } from '../../processo-seletivo.models';
import { versoesDiferentes } from '../../shared/comparacao-de-versoes-do-processo';
import { hidratarDraft } from '../../shared/hidratacao';
import { DRAFT, dtoComCronograma } from '../../shared/hidratacao.testing';
import { faseDaConfiguracao, grupoDaConfiguracaoDaFase } from '../fase/fase-form';
import {
  etapaComoNoFormulario,
  etapaRecemAcrescentada,
  faseComoNoFormulario,
  faseRecemAcrescentada,
} from './cronograma-form';

const cronograma = hidratarDraft(
  DRAFT,
  dtoComCronograma({
    cronogramaFases: [faseDoServidor()],
    etapas: [etapaDoServidor()],
  }),
).cronograma;
const completo = hidratarDraft(
  DRAFT,
  dtoComCronograma({
    cronogramaFases: [faseCompletaDoServidor()],
    etapas: [etapaCompletaDoServidor()],
  }),
).cronograma;

const novaFase = faseRecemAcrescentada({
  tipoFaseId: 'tipo',
  codigo: 'codigo',
  ordem: 1,
  unidadeResponsavelId: null,
});
const novaEtapa = etapaRecemAcrescentada({ ordem: 1, faseCodigo: '' });

function declaracoesDaFase(fase: FaseDoCronograma) {
  return {
    etapaDePreAnaliseChave: fase.etapaDePreAnaliseChave,
    formaDeAberturaDoRecurso: fase.regraRecurso?.formaDeAberturaDoRecurso,
  };
}
function declaracoesDaEtapa(etapa: EtapaPontuada) {
  return {
    condicaoDoPublico: etapa.condicaoDoPublico,
    regraDeDivisaoDeVotos: etapa.regraDeDivisaoDeVotos,
    vinculosDaPreAnalise: etapa.vinculosDaPreAnalise,
  };
}
// Itens recém-acrescentados ainda diferem em outros campos anteriores a esta correção.
describe('declarações nos formulários', () => {
  it('preserva a fase na configuração', () => {
    expect(declaracoesDaFase(completo.fases[0]).formaDeAberturaDoRecurso).toBeDefined();
    for (const fase of [cronograma.fases[0], completo.fases[0]]) {
      expect
        .soft(versoesDiferentes(fase, faseDaConfiguracao(grupoDaConfiguracaoDaFase(fase))))
        .toBe(false);
    }
    expect(
      versoesDiferentes(
        declaracoesDaFase(novaFase),
        declaracoesDaFase(faseDaConfiguracao(grupoDaConfiguracaoDaFase(novaFase))),
      ),
    ).toBe(false);
  });
  it('preserva a fase no cronograma', () => {
    for (const fase of [cronograma.fases[0], completo.fases[0]]) {
      expect.soft(versoesDiferentes(fase, faseComoNoFormulario(fase))).toBe(false);
    }
    expect(
      versoesDiferentes(
        declaracoesDaFase(novaFase),
        declaracoesDaFase(faseComoNoFormulario(novaFase)),
      ),
    ).toBe(false);
  });
  it('preserva a etapa no cronograma', () => {
    for (const etapa of [cronograma.etapas[0], completo.etapas[0]]) {
      expect.soft(versoesDiferentes(etapa, etapaComoNoFormulario(etapa))).toBe(false);
    }
    expect(
      versoesDiferentes(
        declaracoesDaEtapa(novaEtapa),
        declaracoesDaEtapa(etapaComoNoFormulario(novaEtapa)),
      ),
    ).toBe(false);
  });
});
