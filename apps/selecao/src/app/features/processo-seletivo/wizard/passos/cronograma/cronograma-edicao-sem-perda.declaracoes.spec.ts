import { describe, expect, it } from 'vitest';

import {
  ABERTURA,
  etapaCompletaDoServidor,
  faseCompletaDoServidor,
} from '../../shared/cronograma-com-declaracoes.testing';
import { hidratarDraft } from '../../shared/hidratacao';
import { DRAFT, dtoComCronograma } from '../../shared/hidratacao.testing';
import { faseDaConfiguracao, grupoDaConfiguracaoDaFase } from '../fase/fase-form';
import { etapaDoFormulario, grupoDaEtapa } from './cronograma-form';
import { comoComandoDeEtapa, comoComandoDeFase } from './cronograma-para-comando';
import { alterarRecurso } from './recursos-da-etapa';

const cronograma = hidratarDraft(
  DRAFT,
  dtoComCronograma({
    cronogramaFases: [faseCompletaDoServidor()],
    etapas: [etapaCompletaDoServidor()],
  }),
).cronograma;

describe('edição das declarações do cronograma', () => {
  it('preserva a forma de abertura ao mudar o prazo do recurso da fase', () => {
    const grupo = grupoDaConfiguracaoDaFase(cronograma.fases[0]);
    grupo.controls.recurso.controls.prazoValor.setValue('5');

    expect(comoComandoDeFase(faseDaConfiguracao(grupo))).toMatchObject({
      regraRecurso: { prazoValor: 5, formaDeAberturaDoRecurso: ABERTURA },
    });
  });

  it('preserva a forma de abertura ao mudar o prazo do recurso da etapa', () => {
    const grupo = grupoDaEtapa(cronograma.etapas[0]);
    alterarRecurso(grupo, 0, { campo: 'prazoValor', valor: '5' }, []);

    expect(comoComandoDeEtapa(etapaDoFormulario(grupo))).toMatchObject({
      recursos: [{ prazoValor: 5, formaDeAberturaDoRecurso: ABERTURA }],
    });
  });
});
