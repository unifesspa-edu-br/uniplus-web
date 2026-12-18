import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  BASE,
  CALENDARIO_ID,
  LEITURA,
  calendarioCom,
  problema,
} from './calendario-dias-uteis.testing';
import { ModeloDoNovoCalendario } from './modelo-do-novo-calendario';

describe('ModeloDoNovoCalendario', () => {
  const montar = (id?: string) => {
    const parametros = convertToParamMap(id ? { copiarDe: id } : {});
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(parametros) },
        },
        ModeloDoNovoCalendario,
      ],
    });
    return TestBed.inject(ModeloDoNovoCalendario);
  };
  const tick = async () => {
    await Promise.resolve();
    TestBed.inject(ApplicationRef).tick();
  };
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sem origem não faz pedido', async () => {
    const modelo = montar();
    await tick();
    expect(modelo.copiando()).toBe(false);
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });

  it('lê o calendário da origem', async () => {
    const modelo = montar(CALENDARIO_ID);
    await tick();
    TestBed.inject(HttpTestingController).expectOne(LEITURA).flush(calendarioCom([]));
    await tick();
    expect(modelo.calendario()?.id).toBe(CALENDARIO_ID);
    expect(modelo.copiando()).toBe(true);
  });

  it('informa origem não encontrada sem mensagem de falha', async () => {
    const modelo = montar(CALENDARIO_ID);
    await tick();
    TestBed.inject(HttpTestingController)
      .expectOne(LEITURA)
      .flush(...problema(404));
    await tick();
    expect(modelo.naoEncontrado()).toBe(true);
    expect(modelo.mensagemDeErro()).toBeNull();
  });

  it('mostra falha e permite tentar novamente', async () => {
    const modelo = montar(CALENDARIO_ID);
    await tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(LEITURA).flush(...problema(500, { title: 'Falha na leitura' }));
    await tick();
    expect(modelo.mensagemDeErro()).toBe('Falha na leitura');
    modelo.tentarNovamente();
    await tick();
    http.expectOne(LEITURA).flush(calendarioCom([]));
    await tick();
    expect(modelo.calendario()?.id).toBe(CALENDARIO_ID);
  });
});
