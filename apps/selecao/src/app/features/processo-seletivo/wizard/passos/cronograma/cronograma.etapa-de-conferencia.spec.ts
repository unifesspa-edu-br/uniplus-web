import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, TIPO_ETAPA } from './cronograma.testing';

describe('Cronograma: etapa de conferência no editor', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((montada) => {
    tela = montada;
  });

  it('descarta peso, nota mínima e período, e não os oferece mais', () => {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.escolherTipoEtapa(etapa, TIPO_ETAPA);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    etapa.patchValue({ notaMinima: '5', inicio: '2026-03-01T08:00', fim: '2026-03-02T18:00' });

    tela.edicao.escolherCarater(etapa, CaraterEtapaCodigo.CONFERENCIA);
    tela.detectar();

    const { peso, notaMinima, inicio, fim } = etapa.getRawValue();
    expect([peso, notaMinima, inicio, fim]).toEqual(['', '', '', '']);
    expect(tela.nativo.querySelector('#cr-etapa-ini-0')).toBeNull();
    expect(tela.nativo.querySelector('sel-janela-da-etapa')?.textContent).toContain(
      'O prazo desta etapa vem dos formulários',
    );
  });
});
