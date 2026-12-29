import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { snapshotVigente } from '../../processo-seletivo/notas-do-enem/notas-do-enem.testing';

import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { rotaDasAnalises } from '../bancas/bancas.testing';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';

const ID = '11111111-1111-4111-8111-111111111111';

describe('AcompanhamentoDoProcessoPage — aba Bancas', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'acompanhamento/processos/:id', component: AcompanhamentoDoProcessoPage },
        ]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        {
          provide: TiposDeFaseApi,
          useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
        },
        {
          provide: UserContextService,
          useValue: { isAuthenticated: () => true, user: () => ({ id: 'u1' }) },
        },
        CAPACIDADES_DO_TESTE,
        {
          provide: PermissoesService,
          useValue: { estado: () => 'carregada', temAlguma: () => true, tem: () => false },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  async function abrir(endereco: string): Promise<void> {
    harness = await RouterTestingHarness.create(endereco);
    TestBed.tick();
    http.expectOne(`/api/selecao/processos-seletivos/${ID}`).flush({
      id: ID,
      nome: 'Processo de teste',
      situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
      cronogramaFases: [],
      etapas: [],
    });
    await Promise.resolve();
    harness.detectChanges();
    http
      .expectOne(`/api/selecao/processos-seletivos/${ID}/snapshot-vigente`)
      .flush(snapshotVigente());
    if (endereco.endsWith('aba=bancas')) {
      TestBed.tick();
      http.expectOne(rotaDasAnalises(ID)).flush({ analises: [] });
    }
  }

  const secao = () => harness.routeNativeElement?.querySelector('sel-bancas-do-processo');

  it('não cria a seção das bancas enquanto a aba Bancas não é aberta', async () => {
    await abrir(`/acompanhamento/processos/${ID}`);

    expect(secao()).toBeNull();
  });

  it('cria a seção das bancas ao abrir a aba Bancas e a mantém ao passar para outra aba', async () => {
    await abrir(`/acompanhamento/processos/${ID}?aba=bancas`);
    expect(secao()).not.toBeNull();

    await harness.navigateByUrl(`/acompanhamento/processos/${ID}?aba=notas`);
    TestBed.tick();
    http
      .expectOne(`/api/selecao/processos-seletivos/${ID}/snapshot-vigente`)
      .flush(snapshotVigente());
    expect(secao()).not.toBeNull();
  });
});
