import { provideHttpClient, withInterceptors, type HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH, SugestaoNaApuracaoCodigo } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { abrir, atualizar, lista } from './decisao-das-inscricoes.testing';
import { DeferirDialogComponent } from './deferir-dialog.component';
import { EstadoDaDecisao } from './estado-da-decisao';
import { FILTRO_PADRAO_DAS_DECISOES } from './filtro-das-decisoes';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';

const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const inscricao = { inscricaoId: 'a', sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' } };
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};
type Fixture = ComponentFixture<DecisaoDasInscricoesPage>;

describe('Decisão das inscrições: envio pendente e lista', () => {
  const ler = vi.fn();
  let http: HttpTestingController;

  beforeEach(() => {
    ler.mockReset().mockResolvedValue({ estado: 'lida', capacidades });
    const rota = new BehaviorSubject(
      convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'banca' }),
    );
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

  async function preparar(): Promise<{ fixture: Fixture; pedido: HttpRequest<unknown> }> {
    const fixture = await abrir();
    lista(http, url).flush([inscricao]);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('tbody tr button[aria-label^="Indeferir"]').click();
    await atualizar(fixture);
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'motivo', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }]);
    await atualizar(fixture);
    preencher(fixture);
    await atualizar(fixture);
    return { fixture, pedido: await tornarIncerto(fixture) };
  }

  async function tornarIncerto(fixture: Fixture): Promise<HttpRequest<unknown>> {
    const requisicao = http.expectOne(
      (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
    );
    requisicao.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
    return requisicao.request;
  }

  function preencher(fixture: Fixture): void {
    const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
    dialogo.querySelector('select').value = 'motivo';
    dialogo.querySelector('select').dispatchEvent(new Event('change'));
    dialogo.querySelector('textarea').value = 'Justificativa';
    dialogo.querySelector('textarea').dispatchEvent(new Event('input'));
    dialogo.querySelector('button.btn--primary').click();
  }

  async function repetir(fixture: Fixture, pedido: HttpRequest<unknown>): Promise<void> {
    const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
    expect(dialogo.textContent).toContain('Este é o envio anterior');
    expect(dialogo.textContent).toContain('Repetir envio');
    expect(dialogo.querySelector('select').value).toBe('motivo');
    expect(dialogo.querySelector('textarea').value).toBe('Justificativa');
    dialogo.querySelector('button.btn--primary').click();
    await atualizar(fixture);
    const repetido = http.expectOne((req) => req.method === 'POST' && req.url === pedido.url);
    conferirPedido(repetido.request, pedido);
    repetido.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
  }

  function conferirPedido(repetido: HttpRequest<unknown>, pedido: HttpRequest<unknown>): void {
    expect(repetido.body).toEqual(pedido.body);
    expect(repetido.headers.get('Idempotency-Key')).toBe(pedido.headers.get('Idempotency-Key'));
    expect(pedido.headers.get('Idempotency-Key')).toBeTruthy();
  }

  async function responderLista(fixture: Fixture): Promise<void> {
    await atualizar(fixture);
    lista(http, url).flush([inscricao], { headers: { Link: '</api/x?cursor=p2>; rel="next"' } });
    await atualizar(fixture);
  }

  async function concluirDeferimento(fixture: Fixture): Promise<void> {
    fixture.nativeElement.querySelector('tbody tr button[aria-label^="Deferir"]').click();
    await atualizar(fixture);
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'favoravel', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
    await atualizar(fixture);
    preencherDeferimento(fixture);
    await atualizar(fixture);
    http
      .expectOne((req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'))
      .flush({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18T14:00:00Z' });
    await atualizar(fixture);
    await atualizar(fixture);
  }

  function preencherDeferimento(fixture: Fixture): void {
    const dialogo = fixture.nativeElement.querySelector('sel-deferir-dialog');
    dialogo.querySelector('select').value = 'favoravel';
    dialogo.querySelector('select').dispatchEvent(new Event('change'));
    dialogo.querySelector('button.btn--primary').click();
  }

  it('preserva o envio quando o outro diálogo informa mudança de configuração', async () => {
    const { fixture, pedido } = await preparar();
    ler.mockReturnValueOnce(new Promise(() => undefined));
    fixture.debugElement
      .query(By.directive(DeferirDialogComponent))
      .componentInstance.mudouAConfiguracao.emit();
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Verificando o acesso');
    await repetir(fixture, pedido);
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('preserva o envio ao mudar filtro, limite e página', async () => {
    const { fixture, pedido } = await preparar();
    const estado = fixture.debugElement.injector.get(EstadoDaDecisao);
    estado.aplicarFiltro({
      ...FILTRO_PADRAO_DAS_DECISOES,
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
    });
    await responderLista(fixture);
    estado.lista.trocarLimite(25);
    await responderLista(fixture);
    estado.lista.proximaPagina();
    await responderLista(fixture);
    await repetir(fixture, pedido);
  });

  it('preserva o envio ao reler e descobrir a publicação', async () => {
    const { fixture, pedido } = await preparar();
    await concluirDeferimento(fixture);
    await responderLista(fixture);
    fixture.debugElement.injector.get(EstadoDaDecisao).descobrirPublicacao();
    await responderLista(fixture);
    await repetir(fixture, pedido);
  });

  it.each([409, 500])('preserva o envio após erro %s da lista', async (status) => {
    const { fixture, pedido } = await preparar();
    fixture.debugElement.injector.get(EstadoDaDecisao).reler();
    await atualizar(fixture);
    lista(http, url).flush({ code: 'outro' }, { status, statusText: 'Erro' });
    await atualizar(fixture);
    await repetir(fixture, pedido);
  });

  it.each([403, 404])('navega para acesso negado após erro %s da lista', async (status) => {
    const { fixture } = await preparar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.debugElement.injector.get(EstadoDaDecisao).reler();
    await atualizar(fixture);
    lista(http, url).flush({}, { status, statusText: 'Erro' });
    await atualizar(fixture);
    expect(navegar).toHaveBeenCalled();
    expect(String(navegar.mock.calls[0][0])).toBe('/acesso-negado');
  });
});
