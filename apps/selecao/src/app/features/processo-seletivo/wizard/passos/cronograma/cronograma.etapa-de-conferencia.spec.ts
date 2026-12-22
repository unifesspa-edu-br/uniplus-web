import {
  CaraterEtapaCodigo,
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, TIPO_ETAPA, TIPO_ETAPA_NOTA_ENEM } from './cronograma.testing';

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

  it('fala do prazo dos formulários também no tipo com nota do ENEM, ao editar e ao ler', () => {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.escolherTipoEtapa(etapa, TIPO_ETAPA_NOTA_ENEM);
    tela.edicao.escolherCarater(etapa, CaraterEtapaCodigo.CONFERENCIA);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.detectar();
    const texto = (seletor: string): string =>
      tela.nativo.querySelector(seletor)?.textContent ?? '';

    expect(texto('sel-janela-da-etapa')).toContain('O prazo desta etapa vem dos formulários');

    tela.store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    tela.detectar();

    expect(texto('.etapa-bloco')).toContain('O prazo desta etapa vem dos formulários');
    expect(texto('.etapa-bloco')).not.toContain('nota do ENEM do candidato');
  });
});
