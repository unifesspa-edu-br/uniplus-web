import { signal } from '@angular/core';
import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { FORMA_HUMANA } from '../../shared/forma-de-avaliacao';
import { rotuloDaApi } from '../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { catalogosDeTeste, etapa, faseDeAvaliacao } from './cronograma-do-certame.testing';
import { grupoDaEtapa } from './cronograma-form';
import { problemasDoCronograma } from './cronograma-do-certame';
import { etapaLida, type CatalogosDaLeitura } from './leitura-da-etapa';
import {
  caracteresAdmitidos,
  declaraNotaMaxima,
  type TipoDeEtapaDoCatalogo,
} from './regras-da-etapa';

const CONFERENCIA = CaraterEtapaCodigo.CONFERENCIA;

function tipo(admiteConferencia: boolean): TipoDeEtapaDoCatalogo {
  return {
    nome: 'Análise documental',
    avaliacao: {
      admitePontuacao: false,
      admiteEliminacao: true,
      admiteConferencia,
      notaDeOrigemNoEnem: false,
    },
  };
}

const rotulos = (admiteConferencia: boolean): readonly string[] =>
  caracteresAdmitidos(tipo(admiteConferencia), false, CONFERENCIA).map((opcao) => opcao.rotulo);

describe('etapa de conferência', () => {
  it('oferece «Conferência», sem aviso, no tipo que a admite', () => {
    expect(rotulos(true)).toEqual(['Eliminatória', 'Conferência']);
  });

  it('avisa que o caráter gravado deixou de ser admitido quando o tipo não admite conferência', () => {
    expect(rotulos(false)).toEqual(['Eliminatória', 'Conferência (não mais admitido)']);
  });

  it('admite conferência pelo que o cadastro diz, também no tipo com nota do ENEM', () => {
    const opcoes = caracteresAdmitidos(tipo(true), true, '');

    expect(opcoes.map((opcao) => opcao.valor)).toContain(CONFERENCIA);
  });

  it('não declara nota máxima, porque não recebe nota', () => {
    const conferencia = etapa({ carater: CONFERENCIA, tipoEtapaOrigemId: 'tipo-1' });

    expect(declaraNotaMaxima(conferencia, tipo(true))).toBe(false);
  });

  it('é lida como «Conferência», sem nota nem forma, mesmo com o tipo fora do cadastro', () => {
    const catalogos = {
      rotuloDoAto: signal(new Map()),
      tipoEtapaPorId: signal(new Map()),
      rotuloDoTipoDeDecisao: signal(rotuloDaApi),
    } as unknown as CatalogosDaLeitura;
    const gravada = etapa({ carater: CONFERENCIA, formaDeAvaliacao: FORMA_HUMANA });

    const lida = etapaLida(grupoDaEtapa(gravada), catalogos);

    expect([lida.carater, lida.conferencia]).toEqual(['Conferência', true]);
    expect([lida.notaMaxima, lida.formaDeAvaliacao, lida.itensDeAvaliacao]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('é lida com o aviso quando o tipo deixou de admitir conferência', () => {
    const catalogos = {
      rotuloDoAto: signal(new Map()),
      tipoEtapaPorId: signal(new Map([['tipo-1', tipo(false)]])),
      rotuloDoTipoDeDecisao: signal(rotuloDaApi),
    } as unknown as CatalogosDaLeitura;
    const gravada = etapa({ carater: CONFERENCIA, tipoEtapaOrigemId: 'tipo-1' });

    const lida = etapaLida(grupoDaEtapa(gravada), catalogos);

    expect(lida.carater).toBe('Conferência (não mais admitido)');
  });

  it('é recusada antes de gravar no tipo que não admite conferência', () => {
    const problemas = problemasDoCronograma({
      fases: [faseDeAvaliacao],
      etapas: [etapa({ nome: 'Pré-análise', carater: CONFERENCIA, tipoEtapaOrigemId: 'tipo-1' })],
      exigencias: [],
      catalogos: catalogosDeTeste({ tipoDaEtapa: () => tipo(false) }),
    });

    expect(problemas).toContainEqual(expect.stringContaining('não admite conferência'));
  });
});
