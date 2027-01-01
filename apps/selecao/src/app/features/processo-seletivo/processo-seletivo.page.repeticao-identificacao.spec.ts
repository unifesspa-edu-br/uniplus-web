import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  OrigemCandidatosCodigo,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { IdentificacaoPassoComponent } from './wizard/passos/identificacao/identificacao.component';
import { GravacaoDaIdentificacao } from './wizard/passos/identificacao/servicos/gravacao-da-identificacao.service';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import { problema } from './wizard/passos/identificacao/identificacao-identificador.testing';

const ROTA = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/identificador-legivel`;
const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const IDENTIFICADOR = 'medicina-2027';
const FALHA = problema(
  503,
  'uniplus.selecao.processo_seletivo.identificador_legivel_em_uso',
  'Identificador em uso',
);

describe('Repetição da identificação pelo rodapé', () => {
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

  function montar() {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    store.processoSeletivoId.set(PROCESSO_ID);
    store.identificadorGravado.set('anterior');
    store.localidadeGravada.set({ codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' });
    preencherIdentificacao(store);
    store.goTo(1);
    fixture.detectChanges();
    return { fixture, http, store };
  }

  function preencherIdentificacao(store: ProcessoSeletivoPage['store']): void {
    store.patchObjectSection('identificacao', {
      nome: 'Processo',
      unidadeAdministradoraId: 'unidade',
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
      localidade: { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' },
      identificadorLegivel: IDENTIFICADOR,
    });
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  function estado(m: ReturnType<typeof montar>) {
    const componente = m.fixture.debugElement.query(By.directive(IdentificacaoPassoComponent));
    const gravacao = componente.injector.get(GravacaoDaIdentificacao);
    return {
      gravado: m.store.identificadorGravado(),
      recusas: [...gravacao.errosDosCampos()],
      invalidos: [...gravacao.camposInvalidos()],
    };
  }

  async function gravarNormalmente(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    await requisicoes.aguardar(ROTA);
    m.http.expectOne(ROTA).flush(null, { status: 204, statusText: 'No Content' });
    await avancar.mock.results[0].value;
    return estado(m);
  }

  async function repetir(m: ReturnType<typeof montar>) {
    const original = await iniciarSemResposta(m);
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const pedido = m.http.expectOne(ROTA);
    conferirPedido(m, original, pedido);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await requisicoes.aguardar(DETALHE);
    m.http.expectOne(DETALHE).flush(dtoComCronograma({ identificadorLegivel: IDENTIFICADOR }));
    await repeticao.mock.results[0].value;
    return estado(m);
  }

  function conferirPedido(
    m: ReturnType<typeof montar>,
    original: import('@angular/common/http/testing').TestRequest,
    pedido: import('@angular/common/http/testing').TestRequest,
  ): void {
    expect(pedido.request.body).toEqual(original.request.body);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(pedido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
    m.http.expectNone(() => true);
  }

  async function iniciarSemResposta(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    await requisicoes.aguardar(ROTA);
    const original = m.http.expectOne(ROTA);
    original.flush(FALHA.body, FALHA.opts);
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    expect(estado(m).recusas.length).toBeGreaterThan(0);
    return original;
  }

  it('conclui a identificação como na gravação normal após repetir e reler', async () => {
    const normal = montar();
    const esperado = await gravarNormalmente(normal);
    normal.http.verify();
    normal.fixture.destroy();
    const repetida = montar();
    expect(await repetir(repetida)).toEqual(esperado);
    expect(esperado).toEqual({ gravado: IDENTIFICADOR, recusas: [], invalidos: [] });
    repetida.http.verify();
  });

  const ROTA_LOCALIDADE = `${DETALHE}/localidade`;
  const BELEM = { codigoIbge: '1501402', nome: 'Belém', uf: 'PA' };

  async function iniciarMunicipioSemResposta(m: ReturnType<typeof montar>) {
    m.store.patchObjectSection('identificacao', { localidade: BELEM });
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    await requisicoes.aguardar(ROTA);
    m.http.expectOne(ROTA).flush(null, { status: 204, statusText: 'No Content' });
    await requisicoes.aguardar(ROTA_LOCALIDADE);
    const original = m.http.expectOne(ROTA_LOCALIDADE);
    expect(original.request.body).toEqual(BELEM);
    original.flush(FALHA.body, FALHA.opts);
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    return original;
  }

  async function repetirMunicipio(
    m: ReturnType<typeof montar>,
    original: import('@angular/common/http/testing').TestRequest,
  ): Promise<void> {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const pedido = m.http.expectOne(ROTA_LOCALIDADE);
    conferirPedido(m, original, pedido);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await requisicoes.aguardar(DETALHE);
    m.http
      .expectOne(DETALHE)
      .flush(dtoComCronograma({ identificadorLegivel: IDENTIFICADOR, localidade: BELEM }));
    await repeticao.mock.results[0].value;
  }

  it('repete o município sem resposta pelo rodapé com a mesma chave e atualiza o estado', async () => {
    const m = montar();
    const original = await iniciarMunicipioSemResposta(m);
    expect(m.store.identificadorGravado()).toBe(IDENTIFICADOR);
    expect(m.store.localidadeGravada()).toBeUndefined();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    await repetirMunicipio(m, original);
    m.fixture.detectChanges();
    expect(m.store.localidadeGravada()).toEqual(BELEM);
    expect(m.store.identificadorGravado()).toBe(IDENTIFICADOR);
    expect(estado(m).recusas).toEqual([]);
    expect(estado(m).invalidos).toEqual([]);
    expect(botao(m).textContent).not.toContain('Repetir a gravação');
    m.http.verify();
  });
});
