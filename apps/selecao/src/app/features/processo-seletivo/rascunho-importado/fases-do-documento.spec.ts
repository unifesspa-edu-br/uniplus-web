import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import { draftVazio } from '../wizard/passos/revisao/publicacao.testing';
import { faseQueAncoraOPeriodoDeInscricao } from '../wizard/passos/revisao/periodo-de-inscricao';
import { fasesDoDocumento } from './fases-do-documento';

const catalogo = [
  { id: 'inscricao', codigo: 'INSCRICAO', coletaInscricao: true },
  { id: 'resultado', codigo: 'RESULTADO', coletaInscricao: false },
] as TipoFaseDto[];

describe('fases do documento', () => {
  it('preserva a ordem e usa o catálogo para reconhecer a inscrição', () => {
    const resultado = fasesDoDocumento(
      [
        {
          chave: 'a',
          tipoFaseCodigo: 'INSCRICAO',
          noMesmoMomentoDaAnterior: false,
          inicio: '2027-01-01T00:00:00Z',
        },
        { chave: 'b', tipoFaseCodigo: 'RESULTADO', noMesmoMomentoDaAnterior: false },
      ],
      catalogo,
    );
    expect(resultado.fases.map((fase) => [fase.tipoFaseId, fase.ordem])).toEqual([
      ['inscricao', 1],
      ['resultado', 2],
    ]);
    expect(resultado.fases[0].congelados).toBeNull();
    const draft = draftVazio();
    draft.cronograma.fases = resultado.fases;
    expect(
      faseQueAncoraOPeriodoDeInscricao(draft, new Map(catalogo.map((tipo) => [tipo.id, tipo])))
        ?.inicio,
    ).toBe('2027-01-01T00:00:00Z');
  });

  it('não inventa fase de coleta', () => {
    const resultado = fasesDoDocumento(
      [{ chave: 'a', tipoFaseCodigo: 'RESULTADO', noMesmoMomentoDaAnterior: false }],
      catalogo,
    );
    const draft = draftVazio();
    draft.cronograma.fases = resultado.fases;
    expect(
      faseQueAncoraOPeriodoDeInscricao(draft, new Map(catalogo.map((tipo) => [tipo.id, tipo]))),
    ).toBeNull();
  });

  it('informa código desconhecido sem aceitar cronograma incompleto', () => {
    expect(
      fasesDoDocumento(
        [
          { chave: 'a', tipoFaseCodigo: 'DESCONHECIDO', noMesmoMomentoDaAnterior: false },
          { chave: 'b', tipoFaseCodigo: 'DESCONHECIDO', noMesmoMomentoDaAnterior: false },
        ],
        catalogo,
      ),
    ).toEqual({
      fases: [],
      codigosDesconhecidos: ['DESCONHECIDO'],
    });
  });
});
