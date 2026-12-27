import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { RecursosDaInscricaoApi, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { lerCargaDoRecurso } from './carga-do-recurso';

describe('carga do recurso', () => {
  it('não abre a alteração quando a versão gravada vem sem identificação de concorrência', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
      ],
    });
    const resposta = firstValueFrom(
      lerCargaDoRecurso(TestBed.inject(RecursosDaInscricaoApi), {
        processoSeletivoId: 'processo',
        prazoDeRecursoId: 'prazo',
      }),
    );
    const http = TestBed.inject(HttpTestingController);
    const base = 'http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos';
    http.expectOne(base).flush([{ prazoDeRecursoId: 'prazo', podeAlterar: true }]);
    http.expectOne(`${base}/prazo`).flush({ versao: 1 });
    http.expectOne(`${base}/prazo/formulario`).flush({});
    expect(await resposta).toMatchObject({ ok: false, falha: { definitiva: false } });
    http.verify();
  });

  it('informa a recusa ao carregar o formulário e não abre o envio', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
      ],
    });
    const resposta = firstValueFrom(
      lerCargaDoRecurso(TestBed.inject(RecursosDaInscricaoApi), {
        processoSeletivoId: 'processo',
        prazoDeRecursoId: 'prazo',
      }),
    );
    const http = TestBed.inject(HttpTestingController);
    const base = 'http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos';
    http.expectOne(base).flush([{ prazoDeRecursoId: 'prazo', podeApresentar: true }]);
    http
      .expectOne(`${base}/prazo/formulario`)
      .flush(
        { title: 'Formulário indisponível', status: 404 },
        { status: 404, statusText: 'Not Found' },
      );
    expect(await resposta).toMatchObject({ ok: false, falha: { definitiva: true } });
    http.verify();
  });
  it('informa quando o prazo não está na lista', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
      ],
    });
    const api = TestBed.inject(RecursosDaInscricaoApi);
    const resposta = firstValueFrom(
      lerCargaDoRecurso(api, {
        processoSeletivoId: 'processo',
        prazoDeRecursoId: 'prazo',
      }),
    );
    TestBed.inject(HttpTestingController)
      .expectOne('http://api.teste/api/selecao/processos-seletivos/processo/inscricao/recursos')
      .flush([]);
    expect(await resposta).toMatchObject({ ok: false, falha: { definitiva: true } });
    TestBed.inject(HttpTestingController).verify();
  });
});
