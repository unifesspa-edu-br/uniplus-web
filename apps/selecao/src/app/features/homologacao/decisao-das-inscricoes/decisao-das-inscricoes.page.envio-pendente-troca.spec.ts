import { provideHttpClient, withInterceptors, type HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { abrir, atualizar, lista } from './decisao-das-inscricoes.testing';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';

const parametros = { id: 'processo', faseId: 'fase', bancaId: 'banca' };
const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const inscricoes = ['a', 'b'].map((inscricaoId) => ({
  inscricaoId,
  sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' },
}));
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};
type Fixture = ComponentFixture<DecisaoDasInscricoesPage>;

describe('Decisão das inscrições: troca com envio pendente', () => {
  const ler = vi.fn();
  let http: HttpTestingController;
  let rota: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(() => {
    rota = new BehaviorSubject(convertToParamMap(parametros));
    ler.mockReset().mockResolvedValue({ estado: 'lida', capacidades });
    TestBed.configureTestingModule({
      imports: [DecisaoDasInscricoesPage],
      providers: [
        proverVocabulariosDaApuracao(),
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { paramMap: rota } },
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: CapacidadesNaBancaDoProcesso, useValue: { ler } },
        { provide: NotificationService, useValue: { success: vi.fn(), warning: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function preparar(): Promise<Fixture> {
    const fixture = await abrir();
    lista(http, url).flush(inscricoes);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('tbody tr button[aria-label^="Indeferir"]').click();
    await atualizar(fixture);
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'motivo', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }]);
    await atualizar(fixture);
    preencher(fixture);
    await atualizar(fixture);
    return fixture;
  }

  function preencher(fixture: Fixture): void {
    const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
    dialogo.querySelector('select').value = 'motivo';
    dialogo.querySelector('select').dispatchEvent(new Event('change'));
    dialogo.querySelector('textarea').value = 'Justificativa';
    dialogo.querySelector('textarea').dispatchEvent(new Event('input'));
    dialogo.querySelector('button.btn--primary').click();
  }

  function post() {
    return http.expectOne(
      (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
    );
  }

  async function incerto(fixture: Fixture): Promise<HttpRequest<unknown>> {
    const pedido = post();
    pedido.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
    return pedido.request;
  }

  it('mantém a primeira inscrição ao selecionar outra com o diálogo aberto', async () => {
    const fixture = await preparar();
    const pedido = await incerto(fixture);
    fixture.nativeElement.querySelectorAll('tbody tr button[aria-label^="Indeferir"]')[1].click();
    await atualizar(fixture);
    const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
    expect(dialogo.textContent).toContain('Este é o envio anterior');
    expect(dialogo.textContent).toContain('Repetir envio');
    expect(dialogo.querySelector('select').value).toBe('motivo');
    expect(dialogo.querySelector('textarea').value).toBe('Justificativa');
    dialogo.querySelector('button.btn--primary').click();
    await atualizar(fixture);
    const repetido = post();
    expect(repetido.request.url).toBe(pedido.url);
    expect(repetido.request.body).toEqual(pedido.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      pedido.headers.get('Idempotency-Key'),
    );
    repetido.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
  });

  it.each(['id', 'faseId', 'bancaId'])('descarta o envio ao trocar %s', async (parametro) => {
    const fixture = await preparar();
    const pedido = await incerto(fixture);
    ler.mockReturnValueOnce(new Promise(() => undefined));
    rota.next(convertToParamMap({ ...parametros, [parametro]: 'outro' }));
    await atualizar(fixture);
    expect(fixture.nativeElement.querySelector('sel-indeferir-dialog')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Este é o envio anterior');
    http.expectNone((req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'));
    ler.mockResolvedValue({ estado: 'lida', capacidades });
    rota.next(convertToParamMap(parametros));
    await atualizar(fixture);
    await atualizar(fixture);
    lista(http, url).flush(inscricoes);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('tbody tr button[aria-label^="Indeferir"]').click();
    await atualizar(fixture);
    const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'motivo', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }]);
    await atualizar(fixture);
    expect(dialogo.textContent).not.toContain('Este é o envio anterior');
    expect(dialogo.querySelector('textarea').value).toBe('');
    preencher(fixture);
    await atualizar(fixture);
    const novo = post();
    expect(novo.request.headers.get('Idempotency-Key')).not.toBe(
      pedido.headers.get('Idempotency-Key'),
    );
    novo.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
  });
});
