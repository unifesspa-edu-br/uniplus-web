import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { CONFIGURACAO_BASE_PATH } from './tokens';
import { DadosDaTurmaDeIngresso, TurmasDeIngressoApi } from './turmas-de-ingresso.api';

const BASE = 'http://localhost:5000';
const OFERTA_ID = '01960000-0000-7000-0000-0000000000d1';
const TURMA_ID = '01960000-0000-7000-0000-000000000a01';
const TURMAS = `${BASE}/api/configuracao/admin/ofertas-curso/${OFERTA_ID}/turmas`;

const turma: DadosDaTurmaDeIngresso = {
  numero: 1,
  nome: 'Medicina 2027 — turma 1',
  anoDeIngresso: 2027,
  periodoDeIngresso: 2,
  totalDeVagas: 15,
  identificadorDoCurriculoNoSistemaAcademico: '6412',
};

describe('TurmasDeIngressoApi', () => {
  let api: TurmasDeIngressoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(TurmasDeIngressoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('cadastrar() envia os dados da turma com a Idempotency-Key', async () => {
    const promessa = firstValueFrom(api.cadastrar(OFERTA_ID, turma, withIdempotencyKey('k')));
    const req = controller.expectOne(TURMAS);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(turma);
    expect(req.request.headers.get('Idempotency-Key')).toBe('k');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush(TURMA_ID, { status: 201, statusText: 'Created' });
    expect(isApiOk(await promessa)).toBe(true);
  });

  it('alterar() substitui os dados da turma com a Idempotency-Key', async () => {
    const promessa = firstValueFrom(
      api.alterar(OFERTA_ID, TURMA_ID, turma, withIdempotencyKey('k')),
    );
    const req = controller.expectOne(`${TURMAS}/${TURMA_ID}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(turma);
    expect(req.request.headers.get('Idempotency-Key')).toBe('k');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(isApiOk(await promessa)).toBe(true);
  });

  it('excluir() apaga a turma da oferta, sem Idempotency-Key', async () => {
    const promessa = firstValueFrom(api.excluir(OFERTA_ID, TURMA_ID));
    const req = controller.expectOne(`${TURMAS}/${TURMA_ID}`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(isApiOk(await promessa)).toBe(true);
  });

  it('os identificadores não mudam o caminho da requisição', async () => {
    const promessa = firstValueFrom(api.excluir('a/b', '../c'));
    const req = controller.expectOne(
      `${BASE}/api/configuracao/admin/ofertas-curso/a%2Fb/turmas/..%2Fc`,
    );
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(isApiOk(await promessa)).toBe(true);
  });
});
