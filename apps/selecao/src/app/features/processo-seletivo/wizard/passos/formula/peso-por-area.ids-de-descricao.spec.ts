import { afterEach, describe, expect, it } from 'vitest';

import { FormulaPassoComponent } from './formula.component';
import {
  MontagemDe,
  encerrarMontagem,
  escolherNoSeletor,
  montar,
  RESOLUCAO,
  responderPesos,
  seletor,
} from './peso-por-area.testing';

async function montarComEnemSemEscolha(): Promise<MontagemDe<FormulaPassoComponent>> {
  const m = await montar(FormulaPassoComponent);
  m.componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
  m.fixture.detectChanges();
  const caixa = m.el.querySelector<HTMLInputElement>('input[type="checkbox"]');
  expect(caixa).not.toBeNull();
  if (caixa === null) throw new Error('A caixa do ENEM não apareceu.');
  caixa.checked = true;
  caixa.dispatchEvent(new Event('change'));
  m.fixture.detectChanges();
  responderPesos(m);
  m.store.patchObjectSection('classificacao', {
    regraArredondamentoCodigo: 'PRECISAO_TRUNCAR',
    regraArredondamentoVersao: 'v1',
    casasArredondamento: '2',
    regraOrdemAlocacaoCodigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
    regraOrdemAlocacaoVersao: 'v1',
  });
  return m;
}

describe('PesoPorAreaComponent: ids que descrevem o seletor da resolução', () => {
  afterEach(encerrarMontagem);

  it('descreve o seletor só pela dica quando não há pendência nem recusa', async () => {
    const m = await montarComEnemSemEscolha();
    expect(seletor(m).getAttribute('aria-describedby')).toBe('f-resolucao-peso-area-dica');
  });

  it('descreve o seletor primeiro pelo erro e depois pela dica, e volta só à dica ao escolher', async () => {
    const m = await montarComEnemSemEscolha();
    m.componente.validar();
    m.fixture.detectChanges();
    expect(seletor(m).getAttribute('aria-describedby')).toBe(
      'f-resolucao-peso-area-erro f-resolucao-peso-area-dica',
    );

    escolherNoSeletor(m, RESOLUCAO);
    m.fixture.detectChanges();
    expect(seletor(m).getAttribute('aria-describedby')).toBe('f-resolucao-peso-area-dica');
  });
});
