import { describe, expect, it } from 'vitest';

import {
  distribuicao,
  federal,
  par,
  AC,
  INSTITUCIONAL,
  LI_PPI,
} from './distribuicao-de-vagas.testing';
import { quantidadeNaOferta } from './quantidade-na-oferta';

describe('quantidadeNaOferta', () => {
  const ofertaFederal = federal({ modalidades: [par(AC), par(LI_PPI)] });
  const ofertaInstitucional = distribuicao({ modalidades: [par(LI_PPI), par(INSTITUCIONAL)] });

  it('é calculada quando a regra da oferta calcula a composição', () => {
    expect(quantidadeNaOferta(ofertaFederal, LI_PPI.id, 'DENTRO_DA_RESERVA_LEGAL')).toBe(
      'calculada',
    );
  });

  it('é declarada quando a oferta não segue a Lei de Cotas', () => {
    expect(quantidadeNaOferta(ofertaInstitucional, LI_PPI.id, 'DENTRO_DA_RESERVA_LEGAL')).toBe(
      'declarada',
    );
  });

  it('é declarada quando a composição é declarada mesmo na Lei de Cotas', () => {
    const comRetirada = federal({ modalidades: [par(LI_PPI)] });

    expect(quantidadeNaOferta(comRetirada, LI_PPI.id, 'RETIRADA_DE_OUTRA_MODALIDADE')).toBe(
      'declarada',
    );
  });

  it('não é oferecida quando a oferta não tem a modalidade', () => {
    expect(quantidadeNaOferta(ofertaFederal, INSTITUCIONAL.id, 'SUPLEMENTAR_AO_TOTAL')).toBe(
      'nao-oferecida',
    );
  });

  it('não é oferecida quando a composição é desconhecida', () => {
    expect(quantidadeNaOferta(ofertaFederal, LI_PPI.id)).toBe('nao-oferecida');
  });
});
