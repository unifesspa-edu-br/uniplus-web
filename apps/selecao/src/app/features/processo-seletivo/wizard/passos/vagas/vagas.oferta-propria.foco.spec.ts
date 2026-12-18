import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { abrirPasso, criarPassoDeVagas } from './passo-de-vagas.testing';
import { TelaDasVagas } from './tela-das-vagas.testing';
import {
  ACEITA_AS_OPCOES,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  OUTRA_OFERTA,
  PROCESSO_ID,
  REGRA_INSTITUCIONAL,
  declararUmaOpcaoJaGravada,
  distribuicao,
} from './vagas.testing';

const TERCEIRA_OFERTA = '01960000-0000-7000-0000-0000000000f3';

describe('VagasPassoComponent — foco ao abrir e fechar o editor da oferta própria', () => {
  let controller: HttpTestingController;
  let operador: TelaDasVagas;

  beforeEach(async () => {
    const passo = await criarPassoDeVagas([ACEITA_AS_OPCOES]);
    declararUmaOpcaoJaGravada(passo.store);
    abrirPasso(passo, {
      ofertas: [...OFERTAS, { ...OFERTAS[0], id: TERCEIRA_OFERTA }],
      modalidades: MODALIDADES,
      regras: (tipo) => (tipo === 'REGRA_DISTRIBUICAO_VAGAS' ? [REGRA_INSTITUCIONAL] : []),
    });
    passo.store.processoSeletivoId.set(PROCESSO_ID);
    passo.store.patchObjectSection('vagas', {
      ofertas: [OFERTA, OUTRA_OFERTA, TERCEIRA_OFERTA].map(distribuicao),
    });
    passo.fixture.detectChanges();

    controller = passo.controller;
    operador = new TelaDasVagas(passo.fixture);
  });

  afterEach(() => controller.verify());

  function acaoDe(ofertaCursoId: string): HTMLElement | undefined {
    return operador.acaoConfigurarAParte(ofertaCursoId);
  }

  it('leva o foco ao título do editor da oferta que foi configurada à parte', () => {
    operador.configurarAParte(OUTRA_OFERTA);

    const titulo = operador.tituloDoEditorDaOferta(OUTRA_OFERTA);
    expect(titulo?.tagName).toBe('H3');
    expect(titulo?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(titulo);
  });

  it('devolve o foco à ação daquela oferta na tabela ao voltar ao padrão', () => {
    operador.configurarAParte(OUTRA_OFERTA);

    operador.voltarAoPadraoDe(OUTRA_OFERTA);

    expect(acaoDe(OUTRA_OFERTA)).toBeDefined();
    expect(document.activeElement).toBe(acaoDe(OUTRA_OFERTA));
    expect(document.activeElement).not.toBe(acaoDe(OFERTA));
  });

  it('com duas ofertas já à parte, leva o foco ao título do editor da terceira que abre', () => {
    operador.configurarAParte(OFERTA);
    operador.configurarAParte(OUTRA_OFERTA);

    operador.configurarAParte(TERCEIRA_OFERTA);

    expect(operador.tituloDoEditorDaOferta(OFERTA)).not.toBeNull();
    expect(operador.tituloDoEditorDaOferta(OUTRA_OFERTA)).not.toBeNull();
    expect(document.activeElement).toBe(operador.tituloDoEditorDaOferta(TERCEIRA_OFERTA));
  });

  it.each([
    ['a primeira', OFERTA, OUTRA_OFERTA],
    ['a segunda', OUTRA_OFERTA, OFERTA],
  ])(
    'com duas ofertas à parte, ao voltar %s ao padrão o foco vai à ação dela',
    (_caso, alvo, outra) => {
      operador.configurarAParte(OFERTA);
      operador.configurarAParte(OUTRA_OFERTA);

      operador.voltarAoPadraoDe(alvo);

      expect(document.activeElement).toBe(acaoDe(alvo));
      expect(acaoDe(alvo)).toBeDefined();
      expect(document.activeElement).not.toBe(acaoDe(TERCEIRA_OFERTA));
      expect(operador.painelDaOfertaPropria(outra)?.contains(document.activeElement)).toBe(false);
      expect(operador.tituloDoEditorDaOferta(outra)).not.toBeNull();
    },
  );
});
