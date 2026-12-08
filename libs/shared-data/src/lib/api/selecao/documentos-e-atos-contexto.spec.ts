import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  comRecusaDePermissaoTratadaNaChamada,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
} from '@uniplus/shared-core/http';

import { DocumentosEAtosDoProcessoApi } from './documentos-e-atos-do-processo.api';
import { SELECAO_BASE_PATH } from './tokens';

describe('Contexto da listagem de documentos a publicar', () => {
  it('preserva a marca de tratamento local e declara a versão de mídia', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const api = TestBed.inject(DocumentosEAtosDoProcessoApi);
    const http = TestBed.inject(HttpTestingController);
    api
      .listarDocumentosAPublicar('processo', undefined, comRecusaDePermissaoTratadaNaChamada())
      .subscribe();
    const requisicao = http.expectOne(
      '/api/selecao/processos-seletivos/processo/documentos-a-publicar',
    );
    expect(requisicao.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    expect(requisicao.request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'documento-a-publicar',
      version: 1,
    });
    requisicao.flush([]);
    http.verify();
  });
});
