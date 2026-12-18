import { campoDaRecusa, pedeAoMenosUmItem } from './atendimento-especializado';
import { describe, expect, it } from 'vitest';

import {
  aposMarcarCondicao,
  aposMarcarTodas,
  aposRemover,
  ehPcd,
  identificadoresDaOferta,
} from './atendimento-especializado';

const PCD = { id: 'c-pcd', codigo: 'PCD', nome: 'Pessoa com deficiência' };
const OUTRA_PCD = { id: 'c-pcd-2', codigo: 'pcd', nome: 'Pessoa com deficiência (nova)' };
const PPI = { id: 'c-ppi', codigo: 'PPI', nome: 'Pessoa preta, parda ou indígena' };

describe('regra do PcD no atendimento especializado', () => {
  it('reconhece o código PcD sem diferenciar a caixa', () => {
    expect(ehPcd('PCD')).toBe(true);
    expect(ehPcd('pcd')).toBe(true);
    expect(ehPcd('PPI')).toBe(false);
  });

  it('desmarcar a única condição PcD esvazia os tipos de deficiência', () => {
    expect(aposMarcarCondicao([PCD, PPI], PCD, false)).toEqual({
      condicoes: [PPI],
      tiposDeficiencia: [],
    });
  });

  it('desmarcar a condição PcD mantém os tipos quando outra condição PcD resta', () => {
    expect(aposMarcarCondicao([PCD, OUTRA_PCD], PCD, false)).toEqual({ condicoes: [OUTRA_PCD] });
  });

  it('marcar todas sem nenhuma condição PcD esvazia os tipos de deficiência', () => {
    expect(aposMarcarTodas([], [PPI], true)).toEqual({ condicoes: [PPI], tiposDeficiencia: [] });
    expect(aposMarcarTodas([PCD], [PPI], true)).toEqual({ condicoes: [PCD, PPI] });
  });

  it('remover a condição PcD removida esvazia os tipos só se nenhuma outra resta', () => {
    expect(aposRemover([PCD, PPI], PCD.id)).toEqual({ condicoes: [PPI], tiposDeficiencia: [] });
    expect(aposRemover([PCD, OUTRA_PCD], PCD.id)).toEqual({ condicoes: [OUTRA_PCD] });
  });
});

describe('identificadores da oferta de atendimento', () => {
  it('reduz cada lista da oferta aos identificadores dos cadastros', () => {
    const identificadores = identificadoresDaOferta({
      condicoes: [PCD, PPI],
      recursos: [{ id: 'r-1' }],
      tiposDeficiencia: [],
    });

    expect(identificadores).toEqual({
      condicaoIds: ['c-pcd', 'c-ppi'],
      recursoIds: ['r-1'],
      tipoDeficienciaIds: [],
    });
  });
});

describe('conferência da oferta e campos recusados', () => {
  const vazia = { condicoes: [], recursos: [], tiposDeficiencia: [] };
  it('exige item apenas para prova presencial e oferta vazia', () => {
    expect(pedeAoMenosUmItem(vazia, { temProvaPresencial: true, municipios: [] })).toBe(true);
    expect(pedeAoMenosUmItem(vazia, null)).toBe(false);
    expect(pedeAoMenosUmItem(vazia, { temProvaPresencial: false, municipios: [] })).toBe(false);
    for (const campo of ['condicoes', 'recursos', 'tiposDeficiencia']) {
      expect(
        pedeAoMenosUmItem(
          { ...vazia, [campo]: [{ id: 'item' }] },
          { temProvaPresencial: true, municipios: [] },
        ),
      ).toBe(false);
    }
  });
  it('identifica os campos de recusa e ignora outros', () => {
    expect(campoDaRecusa('CondicaoIds[0]')).toBe('condicaoids');
    expect(campoDaRecusa('recursoIds')).toBe('recursoids');
    expect(campoDaRecusa('tipoDeficienciaIds[1]')).toBe('tipodeficienciaids');
    expect(campoDaRecusa('outro')).toBeNull();
  });
});
