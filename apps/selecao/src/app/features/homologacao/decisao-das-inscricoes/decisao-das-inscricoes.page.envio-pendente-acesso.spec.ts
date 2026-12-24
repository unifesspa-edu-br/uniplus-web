import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { INSCRICOES_POR_PEDIDO, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import {
  abrir,
  atualizar,
  clicarAtualizarLista,
  clicarTentarDeNovo,
  conferirPedido,
  lista,
  preparar,
  prepararEmVoo,
  repetir,
} from './decisao-das-inscricoes.testing';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';

// O limite real estoura o prazo ao desenhar todas as linhas; 1.000, 1.001 e 2.400
// inscrições são verificadas sem tabela em pedido-de-deferimento.spec.ts e deferimento-em-conjunto.spec.ts.
vi.mock('@uniplus/shared-data/selecao', async (original) => ({
  ...(await original<typeof import('@uniplus/shared-data/selecao')>()),
  INSCRICOES_POR_PEDIDO: 20,
}));

const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};

describe('Decisão das inscrições: envio pendente e acesso', () => {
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

  it('preserva o indeferimento ao atualizar a lista durante a verificação do acesso', async () => {
    const { fixture, pedido } = await preparar(http, url);
    let resolver!: (valor: { estado: string; capacidades: typeof capacidades }) => void;
    ler.mockReturnValueOnce(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    clicarAtualizarLista(fixture);
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Verificando o acesso');
    resolver({ estado: 'lida', capacidades });
    await atualizar(fixture);
    await repetir(fixture, pedido, http);
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('mantém o envio ao tentar de novo com o acesso indisponível e depois permitido', async () => {
    const { fixture, pedido } = await preparar(http, url);
    const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
    const deferir = fixture.nativeElement.querySelector('sel-deferir-dialog');
    expect(deferir).toBeTruthy();
    ler.mockResolvedValueOnce({ estado: 'indisponivel' });
    clicarAtualizarLista(fixture);
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Não foi possível verificar o acesso');
    expect(fixture.nativeElement.querySelector('sel-indeferir-dialog')).toBe(dialogo);
    expect(fixture.nativeElement.querySelector('sel-deferir-dialog')).toBe(deferir);
    clicarTentarDeNovo(fixture);
    await atualizar(fixture);
    await repetir(fixture, pedido, http);
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('navega para acesso negado ao tentar de novo com o acesso negado', async () => {
    const { fixture } = await preparar(http, url);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    ler
      .mockResolvedValueOnce({ estado: 'indisponivel' })
      .mockResolvedValueOnce({ estado: 'negado' });
    clicarAtualizarLista(fixture);
    await atualizar(fixture);
    clicarTentarDeNovo(fixture);
    await atualizar(fixture);
    expect(navegar).toHaveBeenCalledExactlyOnceWith(
      TestBed.inject(Router).parseUrl('/acesso-negado'),
    );
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('emite decidido e fecha quando a resposta chega durante a revalidação do acesso', async () => {
    const fixture = await prepararEmVoo(http, url);
    const dialogo = fixture.debugElement.query(By.directive(IndeferirDialogComponent))
      .componentInstance as IndeferirDialogComponent;
    const decidido = vi.fn();
    dialogo.decidido.subscribe(decidido);
    const pedido = http.expectOne(
      (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
    );
    let resolver!: (valor: { estado: string; capacidades: typeof capacidades }) => void;
    ler.mockReturnValueOnce(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    clicarAtualizarLista(fixture);
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Verificando o acesso');
    pedido.flush({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18T14:00:00Z' });
    await fixture.whenStable();
    await atualizar(fixture);
    await vi.waitFor(() => expect(TestBed.inject(NotificationService).success).toHaveBeenCalled());
    expect(decidido).toHaveBeenCalledOnce();
    expect(dialogo.aberto()).toBe(false);
    resolver({ estado: 'lida', capacidades });
    await atualizar(fixture);
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('preserva o deferimento ao atualizar a lista durante a verificação do acesso', async () => {
    const fixture = await abrir();
    lista(http, url).flush([
      { inscricaoId: 'a', sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' } },
    ]);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('tbody tr button[aria-label^="Deferir"]').click();
    await atualizar(fixture);
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'motivo', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
    await atualizar(fixture);
    const dialogo = fixture.nativeElement.querySelector('sel-deferir-dialog');
    dialogo.querySelector('select').value = 'motivo';
    dialogo.querySelector('select').dispatchEvent(new Event('change'));
    dialogo.querySelector('button.btn--primary').click();
    await atualizar(fixture);
    const pedido = http.expectOne(
      (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
    );
    pedido.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
    let resolver!: (valor: { estado: string; capacidades: typeof capacidades }) => void;
    ler.mockReturnValueOnce(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    clicarAtualizarLista(fixture);
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Verificando o acesso');
    resolver({ estado: 'lida', capacidades });
    await atualizar(fixture);
    expect(fixture.nativeElement.querySelector('sel-deferir-dialog')).toBe(dialogo);
    expect(dialogo.textContent).toContain('Este é o envio anterior');
    dialogo.querySelector('button.btn--primary').click();
    await atualizar(fixture);
    const repetido = http.expectOne(
      (req) => req.method === 'POST' && req.url === pedido.request.url,
    );
    conferirPedido(repetido.request, pedido.request);
    repetido.flush({}, { status: 500, statusText: 'Erro' });
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('preserva o deferimento em conjunto ao atualizar a lista durante a verificação do acesso', async () => {
    const fixture = await abrir();
    const inscricoes = Array.from({ length: INSCRICOES_POR_PEDIDO + 1 }, (_, i) => ({
      inscricaoId: String(i),
      sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' },
    }));
    lista(http, url).flush(inscricoes);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('sel-faixa-de-deferimento button').click();
    await atualizar(fixture);
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'motivo', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
    await atualizar(fixture);
    const dialogo = fixture.nativeElement.querySelector('sel-parecer-em-conjunto-dialog');
    dialogo.querySelector('select').value = 'motivo';
    dialogo.querySelector('select').dispatchEvent(new Event('change'));
    await atualizar(fixture);
    dialogo.querySelector('button.btn--primary').click();
    await atualizar(fixture);
    const pedido = http.expectOne(
      (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
    );
    expect(pedido.request.body.inscricaoIds).toHaveLength(INSCRICOES_POR_PEDIDO);
    pedido.flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
    let resolver!: (valor: { estado: string; capacidades: typeof capacidades }) => void;
    ler.mockReturnValueOnce(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    clicarAtualizarLista(fixture);
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Verificando o acesso');
    resolver({ estado: 'lida', capacidades });
    await atualizar(fixture);
    expect(fixture.nativeElement.querySelector('sel-parecer-em-conjunto-dialog')).toBe(dialogo);
    expect(dialogo.textContent).toContain('Este é o envio anterior');
    dialogo.querySelector('button.btn--primary').click();
    await atualizar(fixture);
    const repetido = http.expectOne(
      (req) => req.method === 'POST' && req.url === pedido.request.url,
    );
    conferirPedido(repetido.request, pedido.request);
    repetido.flush({}, { status: 500, statusText: 'Erro' });
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });
});
