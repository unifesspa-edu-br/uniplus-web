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
import { distribuirRecusas } from '@uniplus/shared-inscricao/formulario';
import {
  FormulariosDoProcessoApi,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { FormularioPassoComponent } from './wizard/passos/formulario/formulario.component';
import { GravacaoDosFormularios } from './wizard/passos/formulario/servicos/gravacao-dos-formularios.service';
import {
  formularioDoRascunho,
  inscricaoGravada,
} from './wizard/passos/formulario/formulario-de-inscricao.testing';
import {
  BASE,
  FASE_INSCRICAO,
  GRAVADO,
  PROCESSO_ID,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
} from './wizard/passos/formulario/formulario-gravado.testing';
import { CATALOGO, ROTA_FUNDAMENTOS } from './wizard/passos/pagamento/pagamento.testing';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import { faseDoServidor } from './wizard/shared/cronograma-do-servidor.testing';

const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const FASE = { ...faseDoServidor(), id: 'F-INSCRICAO', codigo: 'INSCRICAO' };
const detalhe = (existe: boolean) =>
  dtoComCronograma({
    cronogramaFases: [FASE],
    formularios: existe ? [GRAVADO] : [],
    regrasDerivacao: [],
  });
const ROTAS = [
  ROTA_INSCRICAO,
  `${ROTA_INSCRICAO}/itens`,
  `${ROTA_INSCRICAO}/termos`,
  `${ROTA_PROCESSO}/referencia-temporal-dados`,
];

describe('Repetição das partes de Formulários pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        FormulariosDoProcessoApi,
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
    prepararStore(store);
    fixture.detectChanges();
    const elemento = fixture.debugElement.query(By.directive(FormularioPassoComponent));
    vi.spyOn(elemento.componentInstance as FormularioPassoComponent, 'validar').mockReturnValue({
      valid: true,
    });
    return { fixture, http, store, gravacao: elemento.injector.get(GravacaoDosFormularios) };
  }

  function prepararStore(store: ProcessoSeletivoPage['store']) {
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Formulários'));
    store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO] });
    prepararFormulario(store);
  }

  function prepararFormulario(store: ProcessoSeletivoPage['store']) {
    const conteudo = inscricaoGravada({
      termos: [
        {
          codigo: 'T',
          ordem: 0,
          termo: { termoId: 't', versaoId: 'v' },
          regras: { exibicao: null, obrigatoriedade: { tipo: 'SEMPRE', predicado: null } },
        },
      ],
    });
    store.patchObjectSection('formulario', { formularios: [formularioDoRascunho(conteudo)] });
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function pedido(m: ReturnType<typeof montar>, rota: string) {
    return pedidoEsperado(m, rota);
  }

  async function iniciar(m: ReturnType<typeof montar>, indice: number) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(false));
    for (const rota of ROTAS.slice(0, indice)) (await pedido(m, rota)).flush(null, SEM_CONTEUDO);
    return { original: await pedido(m, ROTAS[indice]), avancar };
  }

  function adicionarRecusa(m: ReturnType<typeof montar>) {
    m.gravacao.recusas.set(
      new Map([
        ['INSCRICAO', distribuirRecusas([{ field: 'titulo', message: 'Recusa anterior' }], {})],
      ]),
    );
  }

  function conferirPedido(original: TestRequest, repetido: TestRequest) {
    expect(repetido.request.body).toEqual(original.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
  }

  async function repetir(m: ReturnType<typeof montar>, indice: number) {
    const { original, avancar } = await iniciar(m, indice);
    original.error(new ProgressEvent('error'));
    if (indice < 3) (await pedido(m, ROTA_PROCESSO)).flush(detalhe(true));
    await avancar.mock.results[0].value;
    adicionarRecusa(m);
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    await concluirRepeticao(m, indice, original);
  }

  async function concluirRepeticao(
    m: ReturnType<typeof montar>,
    indice: number,
    original: TestRequest,
  ) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const repetido = await pedido(m, ROTAS[indice]);
    conferirPedido(original, repetido);
    m.http.expectNone((req) => req.method !== 'GET');
    await confirmarRepeticao(m, repetido, repeticao.mock.results[0].value);
  }

  async function confirmarRepeticao(
    m: ReturnType<typeof montar>,
    repetido: TestRequest,
    conclusao: Promise<void>,
  ) {
    repetido.flush(null, SEM_CONTEUDO);
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(true));
    await conclusao;
    m.fixture.detectChanges();
    m.http.expectNone((req) => req.method !== 'GET');
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      gravado: m.store.draft().formulario.formularios[0].gravado,
      recusas: m.gravacao.recusas(),
    };
  }

  async function normal(m: ReturnType<typeof montar>, indice: number) {
    adicionarRecusa(m);
    const { original, avancar } = await iniciar(m, indice);
    original.flush(null, SEM_CONTEUDO);
    for (const rota of ROTAS.slice(indice + 1)) (await pedido(m, rota)).flush(null, SEM_CONTEUDO);
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(true));
    await avancar.mock.results[0].value;
    return estado(m);
  }

  it.each([
    { indice: 1, nome: 'itens' },
    { indice: 2, nome: 'termos' },
    { indice: 3, nome: 'referência temporal' },
  ])(
    'após repetir $nome, projeta o estado e limpa as recusas como na gravação normal',
    async ({ indice }) => {
      const caminhoNormal = montar();
      const esperado = await normal(caminhoNormal, indice);
      caminhoNormal.http.verify();
      caminhoNormal.fixture.destroy();
      const m = montar();
      const antes = structuredClone(m.store.draft().formulario.formularios[0].conteudo);
      await repetir(m, indice);
      expect(estado(m)).toEqual(esperado);
      expect(estado(m).gravado).toBe(true);
      expect(m.gravacao.recusas().size).toBe(0);
      expect(m.store.draft().formulario.formularios[0].conteudo).toEqual(antes);
      expect(m.store.aceitaEdicao()).toBe(true);
      m.http.verify();
    },
  );
});
