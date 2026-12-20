import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';

import { montarCampoDeMunicipio } from './valor-de-municipio.testing';
import { BUSCA_DE_MUNICIPIOS, ESPERA_DA_DIGITACAO_MS } from './valor-de-municipio';

describe.each([false, true])('descrições do município (múltiplo: %s)', (multiplo) => {
  beforeEach(() => {
    ligarRelogioControlado();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: BUSCA_DE_MUNICIPIOS,
          useValue: () =>
            of({ ok: false as const, status: 500, problem: {}, headers: new HttpHeaders() }),
        },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  function descricao(nativo: HTMLElement): string | null {
    const campo = nativo.querySelector('input[role="combobox"]');
    expect(campo).not.toBeNull();
    const ids = campo?.getAttribute('aria-describedby')?.split(' ') ?? [];
    const contagem = nativo.querySelector('[role="status"]');
    expect(contagem).not.toBeNull();
    expect(contagem?.id).toBe(ids[0]);
    expect(nativo.querySelector(`[id="${ids[0]}"]`)).not.toBeNull();
    return ids.slice(1).join(' ') || null;
  }

  it('não inclui o atributo quando não há descrição nem aviso', () => {
    const cenario = montarCampoDeMunicipio(multiplo);
    cenario.fixture.componentRef.setInput('contagemVisivel', false);
    cenario.fixture.detectChanges();
    expect(cenario.nativo.querySelector('ui-falha-de-leitura-do-campo .field__error')).toBeNull();
    expect(descricao(cenario.nativo)).toBeNull();
  });

  it('mantém cada id uma vez na ordem recebida', () => {
    const cenario = montarCampoDeMunicipio(multiplo);
    cenario.fixture.componentRef.setInput('contagemVisivel', false);
    cenario.fixture.componentRef.setInput('descritoPor', 'a  b a');
    cenario.fixture.detectChanges();
    expect(descricao(cenario.nativo)).toBe('a b');
  });

  it('inclui o id do aviso depois das descrições recebidas', async () => {
    const cenario = montarCampoDeMunicipio(multiplo);
    cenario.fixture.componentRef.setInput('contagemVisivel', false);
    cenario.fixture.componentRef.setInput('descritoPor', 'a  b a');
    cenario.fixture.detectChanges();
    cenario.campo.value = 'Mar';
    cenario.campo.dispatchEvent(new Event('input'));
    await passarOTempo(ESPERA_DA_DIGITACAO_MS);
    cenario.fixture.detectChanges();
    const aviso = cenario.nativo.querySelector<HTMLElement>(
      'ui-falha-de-leitura-do-campo .field__error',
    );
    expect(aviso).not.toBeNull();
    expect(aviso?.id).toBeTruthy();
    expect(descricao(cenario.nativo)).toBe(`a b ${aviso?.id}`);
  });
});
