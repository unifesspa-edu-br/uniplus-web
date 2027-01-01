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
import { beforeEach, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { FormularioDoCronograma } from './wizard/passos/cronograma/servicos/formulario-do-cronograma.service';
import { GravacaoDoCronograma } from './wizard/passos/cronograma/servicos/gravacao-do-cronograma.service';
import { RecusasDoServidorNasEtapas } from './wizard/passos/cronograma/servicos/recusas-do-servidor-nas-etapas.service';
import { GravacaoDosCamposPressupostos } from './wizard/shared/campos-pressupostos.service';
import { cronogramaDe, etapasDe } from './wizard/shared/hidratacao/hidratacao-do-cronograma';
import { etapaDoServidor } from './wizard/shared/cronograma-do-servidor.testing';
import { dtoComCronograma, FASE_COM_RECURSO } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const FASES = `${DETALHE}/cronograma-fases`;
const ETAPAS = `${DETALHE}/etapas`;
const ETAPA = etapaDoServidor({ bancas: [FASE_COM_RECURSO.bancasRequeridas[0]] });
const DTO = dtoComCronograma({
  id: PROCESSO_ID,
  cronogramaFases: [FASE_COM_RECURSO],
  etapas: [ETAPA],
});
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const RECUSA = {
  title: 'Validação',
  status: 422,
  code: 'uniplus.validacao',
  errors: [{ field: 'etapas[0].nome', code: 'nome_invalido', message: 'Nome recusado.' }],
};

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
        withInterceptors([(req, next) => requisicoes.interceptar(req, next), apiResultInterceptor]),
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
  prepararRascunho(store);
  fixture.detectChanges();
  const injetor = fixture.debugElement.query(By.directive(CronogramaPassoComponent)).injector;
  return { fixture, http, store, injetor };
}

function prepararRascunho(store: ProcessoSeletivoPage['store']) {
  store.processoSeletivoId.set(PROCESSO_ID);
  store.goTo(ROTULOS_DOS_PASSOS.indexOf('Cronograma'));
  const etapa = etapasDe(DTO)[0];
  store.patchObjectSection('cronograma', {
    fases: cronogramaDe(DTO).fases,
    etapas: [{ ...etapa, id: null, bancas: etapa.bancas.map((b) => ({ ...b, id: null })) }],
  });
}

function preparar(m: ReturnType<typeof montar>) {
  const servico = m.injetor.get(GravacaoDoCronograma);
  const partes = servico as unknown as Record<string, (...args: never[]) => unknown>;
  vi.spyOn(partes, 'recusaDasOpcoes').mockReturnValue(null);
  vi.spyOn(m.injetor.get(GravacaoDosCamposPressupostos), 'garantirCampos').mockResolvedValue({
    tipo: 'garantidos',
  });
  const conferencia = (servico as unknown as { conferencia: { validar: () => { valid: boolean } } })
    .conferencia;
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
  const fases = await pedidoEsperado(m, FASES);
  fases.flush(null, SEM_CONTEUDO);
  const pedido = await pedidoEsperado(m, ETAPAS);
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
  expect(recusasDoNome(m)).toEqual(
    expect.arrayContaining([expect.objectContaining({ aConferir: false })]),
  );
}

function recusasDoNome(m: ReturnType<typeof montar>) {
  const etapa = m.injetor.get(FormularioDoCronograma).etapas.at(0);
  return m.injetor.get(RecusasDoServidorNasEtapas).recusasDoCampo(etapa, '');
}

async function ler(m: ReturnType<typeof montar>) {
  const pedido = await pedidoEsperado(m, DETALHE);
  pedido.flush(DTO);
}

function estado(m: ReturnType<typeof montar>) {
  const etapa = m.store.draft().cronograma.etapas[0];
  return {
    etapa: etapa.id,
    banca: etapa.bancas[0].id,
    recusa: recusasDoNome(m),
    edicao: m.store.aceitaEdicao(),
  };
}

async function normal(m: ReturnType<typeof montar>) {
  const { pedido, resultado } = await iniciar(m);
  pedido.flush(null, SEM_CONTEUDO);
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

async function concluirRepeticao(m: ReturnType<typeof montar>, original: TestRequest) {
  const pagina = m.fixture.componentInstance as unknown as {
    repetirGravacao: () => Promise<void>;
  };
  const repeticao = vi.spyOn(pagina, 'repetirGravacao');
  botao(m).click();
  const pedido = m.http.expectOne(ETAPAS);
  conferirPedido(m, original, pedido);
  pedido.flush(null, SEM_CONTEUDO);
  await ler(m);
  await ler(m);
  await repeticao.mock.results[0].value;
  m.http.expectNone((req) => req.method !== 'GET');
}

it('recolhe identificadores e limpa recusas como na gravação normal', async () => {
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

function conferirEstado(esperado: ReturnType<typeof estado>) {
  expect(esperado).toEqual({
    etapa: ETAPA.id,
    banca: 'snapshot-banca',
    recusa: [],
    edicao: true,
  });
}
