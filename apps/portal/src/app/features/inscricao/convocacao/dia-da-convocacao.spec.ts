import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ligarRelogioControlado } from '@uniplus/shared-testing';

import { CenarioDaConvocacao, PEDIDO } from './convocacao.testing';
import { DiaDaConvocacao } from './dia-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

describe('DiaDaConvocacao', () => {
  let cenario: CenarioDaConvocacao;

  beforeEach(() => {
    ligarRelogioControlado();
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [...cenario.provedores(), LeituraDaConvocacao, DiaDaConvocacao],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('recomeça a cada leitura da convocação', () => {
    const dia = TestBed.inject(DiaDaConvocacao);
    const leitura = TestBed.inject(LeituraDaConvocacao);
    const lerEm = (instante: string): void => {
      leitura.abrir(PEDIDO);
      cenario.agora = new Date(instante);
      cenario.responder();
      TestBed.tick();
    };
    expect(dia.envio()).toBeNull();

    lerEm('2027-02-03T15:00:00.000Z');
    expect(dia.envio()).toEqual({ instante: '2027-02-03T15:00:00.000Z', fuso: 'America/Belem' });

    lerEm('2027-02-03T15:05:00.000Z');
    expect(dia.envio()?.instante).toBe('2027-02-03T15:05:00.000Z');
  });
});
