import { Injectable, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';

import { AcompanhamentoDoDia } from './acompanhamento-do-dia';
import { FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';

const MINUTO_MS = 60 * 1_000;
const ABERTURA = new Date('2026-12-12T02:50:00Z'); // 23h50 de 11/12 em Belém
const CINCO_MINUTOS_DEPOIS = new Date('2026-12-12T02:55:00Z');
const NOVE_MINUTOS_DEPOIS = new Date('2026-12-12T02:59:00Z');
const MEIA_NOITE = new Date('2026-12-12T03:00:00Z'); // 00h00 de 12/12 em Belém

const FORMULARIOS = [{ formulario: FORMULARIO_DE_INSCRICAO_MOCK }];
const formularios = signal<typeof FORMULARIOS>([]);
const carregada = signal<object | null>(null);

@Injectable()
class DiaDeTeste extends AcompanhamentoDoDia {
  constructor() {
    super({ formularios, carregada });
  }
}

describe('AcompanhamentoDoDia: o dia recomeça a cada carga nova dos formulários', () => {
  let agora: Date;
  let dia: DiaDeTeste;

  const instante = (): string | undefined => dia.envio()?.instante;

  const chegarCarga = (em: Date, recebidos: typeof FORMULARIOS): void => {
    agora = em;
    formularios.set(recebidos);
    carregada.set({ formularios: recebidos });
    TestBed.tick();
  };

  beforeEach(() => {
    ligarRelogioControlado();
    agora = ABERTURA;
    formularios.set([]);
    carregada.set(null);
    TestBed.configureTestingModule({
      providers: [DiaDeTeste, { provide: RELOGIO, useValue: () => agora }],
    });
    dia = TestBed.inject(DiaDeTeste);
    TestBed.tick();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('antes da primeira carga não há envio nem virada do dia agendada', () => {
    expect(dia.envio()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a primeira carga começa o dia no instante em que chega e agenda a virada', () => {
    chegarCarga(CINCO_MINUTOS_DEPOIS, FORMULARIOS);

    expect(dia.envio()).toEqual({
      instante: CINCO_MINUTOS_DEPOIS.toISOString(),
      fuso: 'America/Belem',
    });
    expect(vi.getTimerCount()).toBe(1);
  });

  it('a carga nova recomeça o dia mesmo com os formulários iguais aos de antes', () => {
    chegarCarga(ABERTURA, FORMULARIOS);

    chegarCarga(CINCO_MINUTOS_DEPOIS, FORMULARIOS);
    expect(instante()).toBe(CINCO_MINUTOS_DEPOIS.toISOString());

    chegarCarga(NOVE_MINUTOS_DEPOIS, FORMULARIOS);
    expect(instante()).toBe(NOVE_MINUTOS_DEPOIS.toISOString());
  });

  it('os formulários trocados sem carga nova não recomeçam o dia', () => {
    chegarCarga(ABERTURA, FORMULARIOS);
    agora = CINCO_MINUTOS_DEPOIS;

    formularios.set([...FORMULARIOS]);
    TestBed.tick();

    expect(instante()).toBe(ABERTURA.toISOString());
  });

  it('a carga nova refaz a virada do dia, que acontece uma vez só, à meia-noite do fuso', async () => {
    chegarCarga(ABERTURA, FORMULARIOS);
    await passarOTempo(5 * MINUTO_MS);
    chegarCarga(CINCO_MINUTOS_DEPOIS, FORMULARIOS);
    expect(vi.getTimerCount()).toBe(1);

    agora = MEIA_NOITE;
    await passarOTempo(5 * MINUTO_MS - 1);
    expect(instante()).toBe(CINCO_MINUTOS_DEPOIS.toISOString());

    await passarOTempo(1);
    expect(instante()).toBe(MEIA_NOITE.toISOString());
  });
});
