import { describe, expect, it } from 'vitest';

import {
  AC,
  CATALOGO,
  INSTITUCIONAL,
  LI_PPI,
  distribuicao,
  federal,
  par,
} from './distribuicao-de-vagas.testing';
import { RAMO_LEI_DE_COTAS } from './composicao-de-vagas';
import { padraoAposTrocarDeRegra, trocaDescartaEscolhasDaOferta } from './edicao-do-padrao';
import { PadraoDoEdital } from './padrao-do-edital';

const PADRAO: PadraoDoEdital = {
  regraDistribuicaoCodigo: 'DISTRIB-VAGAS-LEI-12711',
  regraDistribuicaoVersao: '1.0',
  ramoDaDistribuicao: 'LEI_DE_COTAS',
  regraAjusteCodigo: 'AJUSTE-ART-11',
  regraAjusteVersao: '1.0',
  referenciaReservaDemograficaId: 'ref-1',
  modalidades: federal().modalidades,
  pr: '0,5',
};

const TROCA = { codigo: 'OUTRA', versao: '2.0', rol: null, catalogo: [] };

describe('padraoAposTrocarDeRegra', () => {
  it('guarda o ramo que a regra escolhida declara', () => {
    const padrao = padraoAposTrocarDeRegra(PADRAO, { ...TROCA, ramo: 'LEI_DE_COTAS' });

    expect(padrao.ramoDaDistribuicao).toBe('LEI_DE_COTAS');
    expect(padrao.regraAjusteCodigo).toBeUndefined();
    expect(padrao.pr).toBeUndefined();
  });

  it('tira ajuste, referência demográfica e percentual ao sair da Lei de Cotas', () => {
    const padrao = padraoAposTrocarDeRegra(PADRAO, { ...TROCA, ramo: 'QUADRO_FIXADO_NO_EDITAL' });

    expect(padrao).toMatchObject({
      ramoDaDistribuicao: 'QUADRO_FIXADO_NO_EDITAL',
      regraAjusteCodigo: null,
      regraAjusteVersao: null,
      referenciaReservaDemograficaId: null,
      pr: '',
    });
  });

  it('não presume a Lei de Cotas quando a regra não declara o ramo', () => {
    const padrao = padraoAposTrocarDeRegra(PADRAO, { ...TROCA, ramo: null });

    expect(padrao.ramoDaDistribuicao).toBeNull();
    expect(padrao.referenciaReservaDemograficaId).toBeNull();
  });
});

describe('trocaDescartaEscolhasDaOferta', () => {
  const COM_DUAS_MODALIDADES = distribuicao({
    modalidades: [par(INSTITUCIONAL), par(AC)],
    quadro: [{ modalidadeId: INSTITUCIONAL.id, quantidade: '10' }],
  });

  it('descarta quando a regra nova não admite uma modalidade que a oferta escolheu', () => {
    const patch = { modalidades: [par(INSTITUCIONAL)] };

    expect(trocaDescartaEscolhasDaOferta(COM_DUAS_MODALIDADES, patch, CATALOGO)).toBe(true);
  });

  it('descarta quando a regra nova passa a calcular uma quantidade já declarada', () => {
    const oferta = federal({ quadro: [{ modalidadeId: LI_PPI.id, quantidade: '3' }] });
    const patch = { ramoDaDistribuicao: RAMO_LEI_DE_COTAS, modalidades: [par(AC), par(LI_PPI)] };

    expect(trocaDescartaEscolhasDaOferta(oferta, patch, CATALOGO)).toBe(true);
  });

  it('não descarta quando a regra nova mantém as modalidades e as quantidades', () => {
    const patch = {
      regraDistribuicaoCodigo: 'OUTRA',
      modalidades: COM_DUAS_MODALIDADES.modalidades,
    };

    expect(trocaDescartaEscolhasDaOferta(COM_DUAS_MODALIDADES, patch, CATALOGO)).toBe(false);
  });
});
