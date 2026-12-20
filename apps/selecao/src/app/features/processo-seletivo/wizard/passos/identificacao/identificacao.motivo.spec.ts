import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  IDENTIFICADOR,
  LOCALIDADE,
  NOME,
  ORIGEM,
  UNIDADE,
  montarCenarioDeRecusas,
  type CenarioDeRecusas,
} from './identificacao-recusas.testing';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { motivosDaIdentificacao } from './motivos-da-identificacao';
import type { CampoDaIdentificacao } from './recusas-da-criacao';

describe('Motivos dos campos da identificação', () => {
  let store: ProcessoSeletivoStore;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        {
          provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO,
          useValue: signal('motivo-da-pagina'),
        },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
  });

  function motivo(campo: CampoDaIdentificacao): string | null {
    return TestBed.runInInjectionContext(() => motivosDaIdentificacao().doCampo(campo));
  }

  it.each(['nome', 'unidadeAdministradoraId', 'origemCandidatos'] as const)(
    '%s cita o aviso quando o processo foi criado',
    (campo) => {
      store.processoSeletivoId.set('id');
      expect(motivo(campo)).toBe('identificacao-aviso-ja-criado');
    },
  );
  it.each(['identificadorLegivel', 'localidade'] as const)(
    '%s continua sem motivo após a criação',
    (campo) => {
      store.criacaoIndefinida.set(true);
      expect(motivo(campo)).toBe('motivo-da-pagina');
      store.criacaoIndefinida.set(false);
      store.processoSeletivoId.set('id');
      expect(motivo(campo)).toBeNull();
    },
  );
  it.each([
    'nome',
    'unidadeAdministradoraId',
    'origemCandidatos',
    'identificadorLegivel',
    'localidade',
  ] as const)('%s cita a página na criação sem resposta', (campo) => {
    store.criacaoIndefinida.set(true);
    expect(motivo(campo)).toBe('motivo-da-pagina');
  });
  it.each([
    'nome',
    'unidadeAdministradoraId',
    'origemCandidatos',
    'identificadorLegivel',
    'localidade',
  ] as const)('%s cita a página enquanto salva', (campo) => {
    store.salvando.set(true);
    expect(motivo(campo)).toBe('motivo-da-pagina');
  });
});

describe('Descrições dos campos da identificação com recusa', () => {
  let cenario: CenarioDeRecusas;
  const aviso = signal<string | null>('motivo-da-pagina');
  beforeEach(async () => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: aviso });
    cenario = await montarCenarioDeRecusas();
    await cenario.criarRecusado(422, [NOME, UNIDADE, ORIGEM, IDENTIFICADOR, LOCALIDADE]);
  });
  afterEach(() => cenario.controller.verify());

  it.each([
    ['f-nome', 'f-nome-erro'],
    ['f-unidade', 'f-unidade-erro f-unidade-hint'],
    ['f-origem', 'f-origem-erro f-origem-hint'],
    ['f-identificador', 'f-identificador-erro f-identificador-hint'],
    ['f-localidade', 'f-localidade-erro f-localidade-hint'],
  ])('%s descreve motivo da página antes da recusa e da dica ao salvar', (id, restante) => {
    cenario.store.salvando.set(true);
    cenario.fixture.detectChanges();
    expect(cenario.campo(id).getAttribute('aria-describedby')).toBe(`motivo-da-pagina ${restante}`);
  });
  it.each([
    ['f-nome', 'f-nome-erro'],
    ['f-unidade', 'f-unidade-erro f-unidade-hint'],
    ['f-origem', 'f-origem-erro f-origem-hint'],
    ['f-identificador', 'f-identificador-erro f-identificador-hint'],
    ['f-localidade', 'f-localidade-erro f-localidade-hint'],
  ])('%s descreve motivo da página antes da recusa e da dica sem resposta', (id, restante) => {
    cenario.store.criacaoIndefinida.set(true);
    cenario.fixture.detectChanges();
    expect(cenario.campo(id).getAttribute('aria-describedby')).toBe(`motivo-da-pagina ${restante}`);
  });
  it.each([
    ['f-nome', 'f-nome-erro'],
    ['f-unidade', 'f-unidade-erro f-unidade-hint'],
    ['f-origem', 'f-origem-erro f-origem-hint'],
  ])('%s descreve criação antes da recusa e da dica', (id, restante) => {
    cenario.store.processoSeletivoId.set('id');
    cenario.fixture.detectChanges();
    expect(cenario.campo(id).getAttribute('aria-describedby')).toBe(
      `identificacao-aviso-ja-criado ${restante}`,
    );
  });
  it.each([
    ['f-identificador', 'f-identificador-erro f-identificador-hint'],
    ['f-localidade', 'f-localidade-erro f-localidade-hint'],
  ])('%s retira o motivo da página após a criação e mantém recusa e dica', (id, restante) => {
    cenario.store.criacaoIndefinida.set(true);
    cenario.fixture.detectChanges();
    expect(cenario.campo(id).getAttribute('aria-describedby')).toBe(`motivo-da-pagina ${restante}`);
    cenario.store.criacaoIndefinida.set(false);
    cenario.store.processoSeletivoId.set('id');
    cenario.fixture.detectChanges();
    expect(cenario.campo(id).getAttribute('aria-describedby')).toBe(restante);
  });
});
