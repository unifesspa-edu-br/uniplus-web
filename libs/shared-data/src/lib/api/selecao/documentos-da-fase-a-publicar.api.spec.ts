import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DocumentosDaFaseAPublicarApi } from './documentos-da-fase-a-publicar.api';
import { SELECAO_BASE_PATH } from './tokens';

const FASE = { processoId: 'p', faseId: 'f' };
const ROTA = '/api/selecao/processos-seletivos/p/fases/f/documentos-a-publicar';

describe('DocumentosDaFaseAPublicarApi', () => {
  let api: DocumentosDaFaseAPublicarApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(DocumentosDaFaseAPublicarApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista os documentos da fase sem filtro', () => {
    api.listar(FASE).subscribe();

    expect(http.expectOne(ROTA).request.method).toBe('GET');
  });

  it('inicia o envio sem declarar a finalidade', () => {
    const arquivo = { nomeArquivo: 'aviso.pdf', tipoDeMidia: 'application/pdf' };
    api.iniciarEnvio(FASE, arquivo, new HttpContext()).subscribe();

    const pedido = http.expectOne(ROTA);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(arquivo);
  });

  it('confirma o envio com o selo do storage', () => {
    api.confirmarEnvio(FASE, 'd', 'etag', new HttpContext()).subscribe();

    const pedido = http.expectOne(`${ROTA}/d/confirmacao`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ etag: 'etag' });
  });

  it('pede o acesso e remove o documento pela fase', () => {
    api.obterAcesso(FASE, 'd').subscribe();
    api.remover(FASE, 'd').subscribe();

    expect(http.expectOne(`${ROTA}/d/acesso`).request.method).toBe('GET');
    expect(http.expectOne(`${ROTA}/d`).request.method).toBe('DELETE');
  });
});
