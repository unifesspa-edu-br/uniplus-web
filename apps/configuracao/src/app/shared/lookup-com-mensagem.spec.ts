import { HttpHeaders } from '@angular/common/http';
import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { lookupComMensagem } from './lookup-com-mensagem';

const headers = new HttpHeaders();
const problema = {
  type: 'about:blank',
  title: 'Catálogo indisponível',
  status: 503,
  code: 'api.erro',
  traceId: '',
};

describe('lookupComMensagem', () => {
  it('preserva o título da API e distingue uma lista vazia', () => {
    let falha = true;
    const lookup = TestBed.runInInjectionContext(() =>
      lookupComMensagem(
        () => of(falha ? apiFailure(problema, 503, headers) : apiOk([], 200, headers)),
        TestBed.inject(DestroyRef),
      ),
    );
    lookup.recarregar();
    expect(lookup.mensagem()).toBe('Catálogo indisponível');
    expect(lookup.comErro()).toBe(true);
    falha = false;
    lookup.recarregar();
    expect(lookup.mensagem()).toBeNull();
    expect(lookup.comErro()).toBe(false);
    expect(lookup.opcoes()).toEqual([]);
  });

  it('usa a mensagem padrão quando a consulta lança sem resposta', () => {
    const lookup = TestBed.runInInjectionContext(() =>
      lookupComMensagem(() => throwError(() => new Error('privado')), TestBed.inject(DestroyRef)),
    );
    lookup.recarregar();
    expect(lookup.mensagem()).toBe(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });
});
