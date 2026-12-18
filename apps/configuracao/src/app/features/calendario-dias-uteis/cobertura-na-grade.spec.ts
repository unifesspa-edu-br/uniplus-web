import { describe, expect, it } from 'vitest';
import { agruparPorMes, anosDoCalendario } from './calendario-mensal.util';
import { rotuloDoDiaSemOcorrencia } from './dia-nao-util-legivel';

describe('cobertura na grade', () => {
  const cobertura = { inicio: '2026-04-02', fim: '2028-03-01' };

  it('mostra todos os anos cobertos sem dias cadastrados', () => {
    expect(anosDoCalendario([], cobertura)).toEqual([2026, 2027, 2028]);
  });

  it('marca datas fora do período e mantém os limites incluídos', () => {
    const celulas = agruparPorMes([], 2026, undefined, cobertura).flatMap((mes) =>
      mes.semanas.flat(),
    );
    const anterior = celulas.find((celula) => celula?.data === '2026-04-01');
    const inicio = celulas.find((celula) => celula?.data === '2026-04-02');
    expect(anterior?.foraDaCobertura).toBe(true);
    expect(inicio?.foraDaCobertura).toBe(false);
    expect(anterior && rotuloDoDiaSemOcorrencia(anterior)).toContain('fora do período coberto');
    expect(agruparPorMes([], 2026)[0].semanas.flat().find(Boolean)?.foraDaCobertura).toBe(false);
  });
});
