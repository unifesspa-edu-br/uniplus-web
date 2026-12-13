import { describe, expect, it } from 'vitest';
import { nenhumaFaseColetaInscricao } from './fases-da-inscricao';

describe('fases que coletam inscrição', () => {
  const documento = { cronograma: { fases: [{ chave: 'fase', tipoFaseCodigo: 'TIPO' }] } };

  it('usa a fase publicada antes do catálogo', () => {
    const processo = { cronogramaFases: [{ codigo: 'TIPO', tipoFase: { coletaInscricao: true } }] };
    expect(nenhumaFaseColetaInscricao(documento, processo, []).mostrar).toBe(false);
  });

  it('usa o catálogo para fase incluída', () => {
    const catalogo = [{ codigo: 'TIPO', coletaInscricao: true }];
    expect(nenhumaFaseColetaInscricao(documento, null, catalogo).mostrar).toBe(false);
  });

  it('mostra o período apenas quando o tipo é conhecido e não coleta', () => {
    expect(nenhumaFaseColetaInscricao(documento, null, [])).toEqual({
      mostrar: false,
      obrigatorio: false,
    });
    expect(
      nenhumaFaseColetaInscricao(documento, null, [{ codigo: 'TIPO', coletaInscricao: false }]),
    ).toEqual({ mostrar: true, obrigatorio: true });
  });
});
