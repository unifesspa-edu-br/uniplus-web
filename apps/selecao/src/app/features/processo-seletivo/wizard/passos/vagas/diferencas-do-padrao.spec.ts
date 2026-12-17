import { describe, expect, it } from 'vitest';

import { AC, AC_PCD, INSTITUCIONAL, distribuicao, par } from './distribuicao-de-vagas.testing';
import { haOfertaForaDoPadrao, ofertasForaDoPadrao } from './diferencas-do-padrao';

const rotulo = (id: string | null): string => id ?? 'não declarada';

const OFERTAS = [
  distribuicao({ ofertaCursoId: 'a', modalidades: [par(AC), par(AC_PCD)] }),
  distribuicao({ ofertaCursoId: 'b', modalidades: [par(AC), par(AC_PCD)] }),
  distribuicao({
    ofertaCursoId: 'c',
    propria: true,
    pr: '0,75',
    modalidades: [par(AC), par(INSTITUCIONAL)],
  }),
];

describe('ofertasForaDoPadrao', () => {
  it('lista só a oferta que foge do padrão, com o que muda nela', () => {
    const fora = ofertasForaDoPadrao(OFERTAS, rotulo);

    expect(fora.map((oferta) => oferta.ofertaCursoId)).toEqual(['c']);
    expect(fora[0].diferencas).toEqual([
      'Percentual de reserva: 0,75 (padrão: 0,5)',
      `Modalidades a mais: ${INSTITUCIONAL.codigo}`,
      `Modalidades a menos: ${AC_PCD.codigo}`,
    ]);
  });

  it('não lista nada quando todas seguem o mesmo padrão', () => {
    expect(ofertasForaDoPadrao(OFERTAS.slice(0, 2), rotulo)).toEqual([]);
    expect(haOfertaForaDoPadrao(OFERTAS.slice(0, 2))).toBe(false);
  });

  it('usa a oferta que segue o padrão mesmo quando as próprias são maioria', () => {
    const ofertas = [
      distribuicao({ ofertaCursoId: 'a', pr: '0,5' }),
      distribuicao({ ofertaCursoId: 'b', propria: true, pr: '0,75' }),
      distribuicao({ ofertaCursoId: 'c', propria: true, pr: '0,75' }),
      distribuicao({ ofertaCursoId: 'd', propria: true, pr: '0,5' }),
    ];
    expect(haOfertaForaDoPadrao(ofertas)).toBe(true);
    expect(ofertasForaDoPadrao(ofertas, rotulo).map((oferta) => oferta.ofertaCursoId)).toEqual([
      'b',
      'c',
    ]);
  });

  it('lista todas as ofertas quando nenhuma segue o padrão', () => {
    const ofertas = OFERTAS.map((oferta) => ({ ...oferta, propria: true }));
    expect(ofertasForaDoPadrao(ofertas, rotulo).map((oferta) => oferta.ofertaCursoId)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(ofertasForaDoPadrao(ofertas, rotulo)[0].diferencas).toEqual([
      'Regra de distribuição: DISTRIB-VAGAS-INSTITUCIONAL · versão 1.0',
      'Percentual de reserva: 0,5',
      'Regra de ajuste: não se aplica',
      'Referência de reserva demográfica: não declarada',
      'Modalidades: AC, AC_PCD',
    ]);
    expect(haOfertaForaDoPadrao(ofertas)).toBe(true);
  });

  it('avisa que há oferta fora do padrão', () => {
    expect(haOfertaForaDoPadrao(OFERTAS)).toBe(true);
  });
});
