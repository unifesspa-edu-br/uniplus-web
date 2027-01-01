import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ClassificacaoDoProcessoApi,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { FadaPassoComponent } from './wizard/passos/fada/fada.component';
import { ROTA_FADA } from './wizard/passos/fada/fada.component.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const SNAPSHOT = dtoComCronograma({ aplicaFada: false, fada: null });
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };

describe('Fechamento do Fator de Atenuação pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async function configurar() {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        ClassificacaoDoProcessoApi,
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

  async function pedidoEsperado(m: ReturnType<typeof montar>, rota: string) {
    await requisicoes.aguardar(rota);
    return m.http.expectOne(rota);
  }

  function montar() {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Fator de Atenuação'));
    store.patchObjectSection('fada', { aplica: false });
    fixture.detectChanges();
    return prepararComponente(fixture, http);
  }

  function prepararComponente(
    fixture: ReturnType<typeof TestBed.createComponent<ProcessoSeletivoPage>>,
    http: HttpTestingController,
  ) {
    const componente = fixture.debugElement.query(By.directive(FadaPassoComponent))
      .componentInstance as FadaPassoComponent;
    vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
    return { fixture, http, store: fixture.componentInstance.store, componente };
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function iniciar(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    const pedido = await pedidoEsperado(m, ROTA_FADA);
    return { pedido, avancar };
  }

  function estado(m: ReturnType<typeof montar>) {
    const interno = m.componente as unknown as {
      recusasPorCampo: () => ReadonlyMap<string, unknown>;
    };
    return { fada: m.store.draft().fada, recusas: interno.recusasPorCampo() };
  }

  async function normal(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.flush(null, SEM_CONTEUDO);
    await avancar.mock.results[0].value;
    return estado(m);
  }

  function conferirPedido(
    m: ReturnType<typeof montar>,
    original: TestRequest,
    repetido: TestRequest,
  ) {
    expect(repetido.request.body).toEqual(original.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
    m.http.expectNone((pedido) => pedido.method !== 'GET');
  }

  async function repetir(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.error(new ProgressEvent('error'));
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    const interno = m.componente as unknown as {
      recusasPorCampo: { set: (valor: unknown) => void };
    };
    interno.recusasPorCampo.set(new Map([['fator', [{ mensagem: 'Recusado' }]]]));
    await concluirRepeticao(m, pedido);
    return estado(m);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, original: TestRequest) {
    const repeticao = observarRepeticao(m);
    const fechamento = vi.spyOn(
      m.componente as unknown as Record<string, () => void>,
      'limparRecusas',
    );
    botao(m).click();
    const pedido = m.http.expectOne(ROTA_FADA);
    conferirPedido(m, original, pedido);
    pedido.flush(null, SEM_CONTEUDO);
    await responderLeitura(m);
    await repeticao.mock.results[0].value;
    expect(fechamento).toHaveBeenCalledOnce();
    expect(m.store.draft().fada.aplica).toBe(false);
    expect(m.store.aceitaEdicao()).toBe(true);
  }

  async function responderLeitura(m: ReturnType<typeof montar>) {
    const leitura = await pedidoEsperado(m, DETALHE);
    leitura.flush(SNAPSHOT);
  }

  function observarRepeticao(m: ReturnType<typeof montar>) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    return vi.spyOn(pagina, 'repetirGravacao');
  }

  it('conclui o Fator de Atenuação após repetição como no caminho normal', async () => {
    const primeira = montar();
    const esperado = await normal(primeira);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar();
    expect(await repetir(segunda)).toEqual(esperado);
    segunda.http.verify();
  });
});
