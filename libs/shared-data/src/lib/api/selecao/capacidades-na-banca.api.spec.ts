import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
  buildVendorMimeAccept,
  comRecusaDePermissaoTratadaNaChamada,
  isApiOk,
} from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi } from './capacidades-na-banca.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO = '01960000-0000-7000-0000-000000000001';
const ROTA = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}/capacidades-na-banca`;

describe('CapacidadesNaBancaApi', () => {
  let api: CapacidadesNaBancaApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(CapacidadesNaBancaApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('obter() lê as cinco indicações do processo pelo tipo de mídia da consulta', async () => {
    const promise = firstValueFrom(api.obter(PROCESSO));
    const req = controller.expectOne(ROTA);

    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('capacidades-na-banca', 1),
    );
    req.flush({
      gerarEnvioAoInep: true,
      importarRetornoDoInep: true,
      consultarRetornoDoInep: true,
      consultarEnviosDoInep: false,
      decidirHomologacao: false,
    });

    const resultado = await promise;
    expect(isApiOk(resultado) && resultado.data.gerarEnvioAoInep).toBe(true);
  });

  it('obter() mantém no contexto da chamada a marca recebida de quem a pediu', async () => {
    const promise = firstValueFrom(api.obter(PROCESSO, comRecusaDePermissaoTratadaNaChamada()));
    const req = controller.expectOne(ROTA);

    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    req.flush({
      gerarEnvioAoInep: false,
      importarRetornoDoInep: false,
      consultarRetornoDoInep: false,
      consultarEnviosDoInep: false,
      decidirHomologacao: false,
    });

    expect(isApiOk(await promise)).toBe(true);
  });

  it('obter() devolve a recusa quando o processo não existe', async () => {
    const promise = firstValueFrom(api.obter(PROCESSO));
    controller
      .expectOne(ROTA)
      .flush(
        { status: 404, code: 'uniplus.selecao.processo_seletivo.nao_encontrado' },
        { status: 404, statusText: 'Not Found' },
      );

    expect(isApiOk(await promise)).toBe(false);
  });
});
