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
import { GeoApi } from '@uniplus/shared-data/geo';
import { ProcessosSeletivosApi, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { apiOk } from '@uniplus/shared-core/http';
import { HttpHeaders } from '@angular/common/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';
import { ProvaPresencialPassoComponent } from './wizard/passos/prova-presencial/prova-presencial.component';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const ROTA = `${DETALHE}/prova-presencial`;
const MUNICIPIO = { codigoIbge: '1504208', uf: 'PA', nome: 'Marabá' };
const DECLARACAO = { temProvaPresencial: true, municipios: [MUNICIPIO] };
const ESTADO_FINAL_DA_GRAVACAO = {
  gravada: { processoId: PROCESSO_ID, declaracao: DECLARACAO },
  servidor: DECLARACAO,
  rascunho: DECLARACAO,
  recusas: { escolha: [], lista: [], porMunicipio: new Map() },
  aviso: null,
};
const DTO = dtoComCronograma({ provaPresencial: DECLARACAO });
const GEO = { obterCidade: () => of(apiOk(MUNICIPIO, 200, new HttpHeaders())) };

describe('Repetição da prova presencial pelo rodapé', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: GeoApi, useValue: GEO },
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
    prepararPasso(store);
    fixture.detectChanges();
    const componente = fixture.debugElement.query(By.directive(ProvaPresencialPassoComponent))
      .componentInstance as ProvaPresencialPassoComponent;
    return { fixture, http, store, gravacao: componente.gravacao };
  }

  function prepararPasso(store: ProcessoSeletivoPage['store']): void {
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(10);
    store.patchObjectSection('provaPresencial', DECLARACAO);
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      gravada: m.gravacao.gravadaNoServidor(),
      servidor: m.store.provaPresencialGravada(),
      rascunho: m.store.draft().provaPresencial,
      recusas: m.gravacao.recusasDaGravacao(),
      aviso: m.gravacao.aviso(),
    };
  }

  async function iniciar(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    await requisicoes.aguardar(ROTA);
    return { pedido: m.http.expectOne(ROTA), avancar };
  }

  async function normal(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    const leitura = await pedidoEsperado(m, DETALHE);
    leitura.flush(DTO);
    await avancar.mock.results[0].value;
    return estado(m);
  }

  function conferirPedido(
    m: ReturnType<typeof montar>,
    original: TestRequest,
    pedido: TestRequest,
  ) {
    expect(pedido.request.body).toEqual(original.request.body);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(pedido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
    m.http.expectNone((req) => req.method !== 'GET');
  }

  async function iniciarSemResposta(m: ReturnType<typeof montar>) {
    const { pedido: original, avancar } = await iniciar(m);
    original.error(new ProgressEvent('error'));
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    m.gravacao.recusasDaGravacao.set({
      escolha: [],
      lista: [],
      porMunicipio: new Map([['1504208', []]]),
    });
    return original;
  }

  async function repetir(m: ReturnType<typeof montar>) {
    const original = await iniciarSemResposta(m);
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    const fechamento = observarFechamento(m);
    await concluirRepeticao(m, original, repeticao);
    expect(fechamento).toHaveBeenCalledOnce();
    return estado(m);
  }

  function observarFechamento(m: ReturnType<typeof montar>) {
    return vi.spyOn(
      m.gravacao as unknown as { confirmarGravacao: () => Promise<unknown> },
      'confirmarGravacao',
    );
  }

  async function concluirRepeticao(
    m: ReturnType<typeof montar>,
    original: TestRequest,
    repeticao: ReturnType<typeof vi.spyOn>,
  ) {
    botao(m).click();
    const pedido = m.http.expectOne(ROTA);
    conferirPedido(m, original, pedido);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    const leitura = await pedidoEsperado(m, DETALHE);
    leitura.flush(DTO);
    await repeticao.mock.results[0].value;
  }

  it('conclui a gravação da prova presencial lendo de volta o que o servidor guardou', async () => {
    const m = montar();
    expect(await normal(m)).toEqual(ESTADO_FINAL_DA_GRAVACAO);
    m.http.verify();
  });

  it('conclui a prova presencial no mesmo estado da gravação normal depois de repetir a gravação sem resposta e reler', async () => {
    const m = montar();
    expect(await repetir(m)).toEqual(ESTADO_FINAL_DA_GRAVACAO);
    m.http.verify();
  });
});
