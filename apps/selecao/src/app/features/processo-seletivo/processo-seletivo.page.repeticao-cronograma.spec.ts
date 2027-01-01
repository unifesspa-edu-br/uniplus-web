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
  CronogramaDoProcessoApi,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { GravacaoDoCronograma } from './wizard/passos/cronograma/servicos/gravacao-do-cronograma.service';
import { RecusasDoServidorNasFases } from './wizard/passos/cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { GravacaoDosCamposPressupostos } from './wizard/shared/campos-pressupostos.service';
import { cronogramaDe } from './wizard/shared/hidratacao/hidratacao-do-cronograma';
import { FASE_COM_RECURSO, dtoComCronograma } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const FASES = `${DETALHE}/cronograma-fases`;
const DTO = dtoComCronograma({ id: PROCESSO_ID, cronogramaFases: [FASE_COM_RECURSO] });
const ID_FASE = FASE_COM_RECURSO.tipoFase.origemId;
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const RECUSA = {
  title: 'Validação',
  status: 422,
  code: 'uniplus.validacao',
  errors: [{ field: 'fases[0].ordem', code: 'ordem_invalida', message: 'Ordem recusada.' }],
};

describe('Fechamento do cronograma pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        CronogramaDoProcessoApi,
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
    prepararRascunho(fixture);
    const store = fixture.componentInstance.store;
    const injetor = fixture.debugElement.query(By.directive(CronogramaPassoComponent)).injector;
    return { fixture, http, store, injetor };
  }

  function prepararRascunho(
    fixture: import('@angular/core/testing').ComponentFixture<ProcessoSeletivoPage>,
  ) {
    const store = fixture.componentInstance.store;
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Cronograma'));
    const fase = cronogramaDe(DTO).fases[0];
    store.patchObjectSection('cronograma', {
      fases: [
        { ...fase, bancasRequeridas: fase.bancasRequeridas.map((b) => ({ ...b, id: null })) },
      ],
    });
    fixture.detectChanges();
  }

  function preparar(m: ReturnType<typeof montar>) {
    const servico = m.injetor.get(GravacaoDoCronograma);
    const partes = servico as unknown as Record<string, (...args: never[]) => unknown>;
    vi.spyOn(partes, 'recusaDasOpcoes').mockReturnValue(null);
    vi.spyOn(m.injetor.get(GravacaoDosCamposPressupostos), 'garantirCampos').mockResolvedValue({
      tipo: 'garantidos',
    });
    const conferencia = (
      servico as unknown as { conferencia: { validar: () => { valid: boolean } } }
    ).conferencia;
    vi.spyOn(conferencia, 'validar').mockReturnValue({ valid: true });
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
    const pedido = await pedidoEsperado(m, FASES);
    return {
      pedido,
      resultado: avancar.mock.results[avancar.mock.results.length - 1].value as Promise<void>,
    };
  }

  async function semearRecusa(m: ReturnType<typeof montar>) {
    const { pedido, resultado } = await iniciar(m);
    pedido.flush(RECUSA, {
      status: 422,
      statusText: 'Unprocessable Content',
      headers: { 'content-type': 'application/problem+json' },
    });
    await resultado;
    m.fixture.detectChanges();
    expect(m.injetor.get(RecusasDoServidorNasFases).recusasDoCampo(ID_FASE, '')).toEqual(
      expect.arrayContaining([expect.objectContaining({ aConferir: false })]),
    );
  }

  async function ler(m: ReturnType<typeof montar>) {
    const pedido = await pedidoEsperado(m, DETALHE);
    pedido.flush(DTO);
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      fases: [...m.store.fasesGravadas()],
      banca: m.store.draft().cronograma.fases[0].bancasRequeridas[0].id,
      recusas: m.injetor.get(RecusasDoServidorNasFases).recusasDaFase(ID_FASE),
      edicao: m.store.aceitaEdicao(),
    };
  }

  async function normal(m: ReturnType<typeof montar>) {
    const { pedido, resultado } = await iniciar(m);
    pedido.flush(null, SEM_CONTEUDO);
    await ler(m);
    const etapas = await pedidoEsperado(m, `${DETALHE}/etapas`);
    etapas.flush(null, SEM_CONTEUDO);
    await ler(m);
    await ler(m);
    await resultado;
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
    m.http.expectNone((req) => req.method !== 'GET');
  }

  async function repetir(m: ReturnType<typeof montar>) {
    const { pedido, resultado } = await iniciar(m);
    pedido.error(new ProgressEvent('error'));
    await resultado;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    await concluirRepeticao(m, pedido);
    return estado(m);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, pedido: TestRequest) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const repetido = m.http.expectOne(FASES);
    conferirPedido(m, pedido, repetido);
    repetido.flush(null, SEM_CONTEUDO);
    await ler(m);
    await ler(m);
    await repeticao.mock.results[0].value;
  }

  function conferirEstado(esperado: ReturnType<typeof estado>) {
    expect(esperado).toEqual({
      fases: [ID_FASE],
      banca: 'snapshot-banca',
      recusas: [],
      edicao: true,
    });
  }

  it('conclui fases e identificadores repetidos como na gravação normal', async () => {
    const primeira = montar();
    preparar(primeira);
    await semearRecusa(primeira);
    const esperado = await normal(primeira);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar();
    preparar(segunda);
    await semearRecusa(segunda);
    expect(await repetir(segunda)).toEqual(esperado);
    conferirEstado(esperado);
    segunda.http.verify();
  });
});
