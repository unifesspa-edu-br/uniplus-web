import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  FundamentoIsencao,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PagamentoPassoComponent } from './wizard/passos/pagamento/pagamento.component';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
  ROTA_TAXA,
} from './wizard/passos/pagamento/pagamento.testing';

describe('Gravação de pagamento pelo rodapé', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        provideHttpClient(
          withInterceptors([
            (req, next) => requisicoes.interceptar(req, next),
            apiResultInterceptor,
          ]),
        ),
        provideHttpClientTesting(),
      ],
    });
    semVocabulariosDaRegraDaPagina();
    await TestBed.compileComponents();
  });

  function montarPagamentoNaPagina() {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(2);
    store.patchObjectSection('pagamento', {
      cobra: true,
      valor: '150',
      fundamentos: [FundamentoIsencao.CADASTRO_UNICO],
    });
    fixture.detectChanges();
    return { fixture, http, store };
  }

  function botaoDoRodape(
    fixture: ReturnType<typeof montarPagamentoNaPagina>['fixture'],
  ): HTMLButtonElement {
    const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!botao) throw new Error('Botão do rodapé não encontrado');
    return botao;
  }

  function conferirPedidoRepetido(
    original: import('@angular/common/http/testing').TestRequest,
    repetida: import('@angular/common/http/testing').TestRequest,
  ): void {
    expect(repetida.request.body).toEqual(original.request.body);
    expect(repetida.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetida.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
  }

  async function iniciarGravacao(
    montagem: ReturnType<typeof montarPagamentoNaPagina>,
    doisCliques = false,
  ) {
    const { fixture, http } = montagem;
    const avancar = vi.spyOn(fixture.componentInstance, 'nextOrPublish');
    const botao = botaoDoRodape(fixture);
    botao.click();
    if (doisCliques) botao.click();
    await requisicoes.aguardar(ROTA_TAXA);
    const original = http.expectOne(ROTA_TAXA);
    http.expectNone(ROTA_TAXA);
    original.error(new ProgressEvent('error'));
    await avancar.mock.results[0].value;
    fixture.detectChanges();
    return original;
  }

  it('repete o corpo original e a chave pelo rodapé após alterar o rascunho', async () => {
    const montagem = montarPagamentoNaPagina();
    const { fixture, http, store } = montagem;
    const original = await iniciarGravacao(montagem);
    expect(botaoDoRodape(fixture).textContent).toContain('Repetir a gravação');
    expect(store.aceitaEdicao()).toBe(false);
    store.patchObjectSection('pagamento', { valor: '250' });
    const pagina = fixture.componentInstance as unknown as { repetirGravacao: () => Promise<void> };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botaoDoRodape(fixture).click();
    const repetida = http.expectOne(ROTA_TAXA);
    conferirPedidoRepetido(original, repetida);
    http.expectNone(() => true);
    repetida.error(new ProgressEvent('error'));
    await repeticao.mock.results[0].value;
    http.verify();
  });

  it('envia um pedido ao clicar duas vezes em gravar e em repetir', async () => {
    const montagem = montarPagamentoNaPagina();
    const { fixture, http } = montagem;
    await iniciarGravacao(montagem, true);
    const repetir = botaoDoRodape(fixture);
    expect(repetir.textContent).toContain('Repetir a gravação');
    const pagina = fixture.componentInstance as unknown as { repetirGravacao: () => Promise<void> };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    repetir.click();
    repetir.click();
    const repetida = http.expectOne(ROTA_TAXA);
    http.expectNone(ROTA_TAXA);
    repetida.error(new ProgressEvent('error'));
    await repeticao.mock.results[0].value;
    http.verify();
  });

  async function repetirComSucesso(montagem: ReturnType<typeof montarPagamentoNaPagina>) {
    const original = await iniciarGravacao(montagem);
    const { fixture, http } = montagem;
    const pagina = fixture.componentInstance as unknown as { repetirGravacao: () => Promise<void> };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botaoDoRodape(fixture).click();
    const pedido = http.expectOne(ROTA_TAXA);
    conferirPedidoRepetido(original, pedido);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await requisicoes.aguardar(`${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`);
    http
      .expectOne(`${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`)
      .flush(dtoComCronograma({}));
    await repeticao.mock.results[0].value;
  }

  it('conclui pagamento após repetir e reler sem pendências ou recusas', async () => {
    const montagem = montarPagamentoNaPagina();
    await repetirComSucesso(montagem);
    const { fixture, http, store } = montagem;
    const pagamento = fixture.debugElement.query(By.directive(PagamentoPassoComponent))
      .componentInstance as PagamentoPassoComponent;
    expect(store.aceitaEdicao()).toBe(true);
    expect(store.releituraPendente()).toBe(false);
    expect(pagamento.recusas().size).toBe(0);
    expect(pagamento.erroDeGravacao()).toBeNull();
    http.verify();
  });
});
