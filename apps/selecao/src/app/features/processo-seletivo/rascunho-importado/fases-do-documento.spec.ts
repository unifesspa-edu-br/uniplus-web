import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import { draftVazio } from '../wizard/passos/revisao/publicacao.testing';
import { faseQueAncoraOPeriodoDeInscricao } from '../wizard/passos/revisao/periodo-de-inscricao';
import { comoComandoDeFase } from '../wizard/passos/cronograma/cronograma-para-comando';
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

  describe('assinantes da fase', () => {
    const DIOGO = '0196b3c2-8a10-7c3e-b5d2-6f1e4a9c2d71';
    const BETINA = '0196b3c2-8a10-7c3e-b5d2-6f1e4a9c2d72';

    it('levam à gravação do cronograma a mesma lista, na mesma ordem lida', () => {
      const { fases } = fasesDoDocumento(
        [
          {
            chave: 'a',
            tipoFaseCodigo: 'INSCRICAO',
            noMesmoMomentoDaAnterior: false,
            assinantes: [BETINA, DIOGO],
          },
        ],
        catalogo,
      );

      expect(comoComandoDeFase(fases[0])).toHaveProperty('assinantes', [BETINA, DIOGO]);
    });

    it('ausentes no documento, ficam ausentes do comando', () => {
      const { fases } = fasesDoDocumento(
        [
          { chave: 'a', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false },
          {
            chave: 'b',
            tipoFaseCodigo: 'RESULTADO',
            noMesmoMomentoDaAnterior: false,
            assinantes: [],
          },
        ],
        catalogo,
      );

      expect(comoComandoDeFase(fases[0])).not.toHaveProperty('assinantes');
      expect(comoComandoDeFase(fases[1])).not.toHaveProperty('assinantes');
    });
  });
});
