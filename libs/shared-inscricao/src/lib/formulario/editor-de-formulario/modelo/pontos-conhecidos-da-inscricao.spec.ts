import { describe, expect, it } from 'vitest';
import { pontosConhecidosDaInscricao } from './pontos-conhecidos-da-inscricao';

const fases = [
  { codigo: 'INSCRICAO', coletaInscricao: true },
  { codigo: 'RESULTADO', coletaInscricao: false },
];

describe('pontos conhecidos da inscrição', () => {
  it('inclui somente as fases que coletam inscrição', () => {
    expect([...(pontosConhecidosDaInscricao('INSCRICAO', fases) ?? [])]).toEqual(['INSCRICAO']);
  });
  it('retorna conjunto vazio sem fases de inscrição', () => {
    expect(pontosConhecidosDaInscricao('INSCRICAO', [])?.size).toBe(0);
  });
  it('não restringe outras finalidades', () => {
    expect(pontosConhecidosDaInscricao('HABILITACAO', fases)).toBeNull();
  });
});
