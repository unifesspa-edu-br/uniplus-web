import { describe, expect, it } from 'vitest';
import {
  coberturaContem,
  coberturaDe,
  coberturaOrdenada,
  motivoParaNaoIncluirDia,
  periodoLegivel,
} from './cobertura-do-calendario';

describe('cobertura do calendário', () => {
  const cobertura = { inicio: '2026-01-01', fim: '2026-12-31' };

  it('inclui os dois limites e exclui datas fora do período', () => {
    expect(coberturaContem(cobertura, cobertura.inicio)).toBe(true);
    expect(coberturaContem(cobertura, cobertura.fim)).toBe(true);
    expect(coberturaContem(cobertura, '2025-12-31')).toBe(false);
    expect(coberturaContem(cobertura, '2027-01-01')).toBe(false);
  });

  it('aceita início igual ao fim e rejeita fim anterior', () => {
    const umDia = { inicio: cobertura.inicio, fim: cobertura.inicio };
    expect(coberturaOrdenada(umDia)).toBe(true);
    expect(coberturaContem(umDia, cobertura.inicio)).toBe(true);
    expect(coberturaOrdenada({ inicio: cobertura.fim, fim: cobertura.inicio })).toBe(false);
  });

  it('retorna cobertura apenas quando as duas datas foram declaradas', () => {
    expect(coberturaDe({ inicioDaCobertura: cobertura.inicio })).toBeNull();
    expect(coberturaDe({ fimDaCobertura: cobertura.fim })).toBeNull();
    expect(
      coberturaDe({ inicioDaCobertura: cobertura.inicio, fimDaCobertura: cobertura.fim }),
    ).toEqual(cobertura);
  });

  it('mostra o período em formato brasileiro', () => {
    expect(periodoLegivel(cobertura)).toBe('de 01/01/2026 a 31/12/2026');
  });

  it('explica a recusa quando a cobertura falta ou está invertida', () => {
    const motivo = 'Este calendário não declara a cobertura; não é possível incluir dia.';
    expect(motivoParaNaoIncluirDia(null, cobertura.inicio)).toBe(motivo);
    expect(
      motivoParaNaoIncluirDia({ inicio: cobertura.fim, fim: cobertura.inicio }, cobertura.inicio),
    ).toBe(motivo);
  });

  it('explica a recusa antes ou depois do período e aceita uma data dentro', () => {
    const motivo = 'Este dia está fora do período coberto (de 01/01/2026 a 31/12/2026).';
    expect(motivoParaNaoIncluirDia(cobertura, '2025-12-31')).toBe(motivo);
    expect(motivoParaNaoIncluirDia(cobertura, '2027-01-01')).toBe(motivo);
    expect(motivoParaNaoIncluirDia(cobertura, '2026-06-01')).toBeNull();
  });
});
