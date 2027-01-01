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
  FASE_INSCRICAO,
  GRAVADO,
  PROCESSO_ID,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
  BASE,
} from './wizard/passos/formulario/formulario-gravado.testing';
import { CATALOGO, ROTA_FUNDAMENTOS } from './wizard/passos/pagamento/pagamento.testing';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import { faseDoServidor } from './wizard/shared/cronograma-do-servidor.testing';

const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
type PaginaComRepeticao = { repetirGravacao: () => Promise<void> };
const FASE = { ...faseDoServidor(), id: 'F-INSCRICAO', codigo: 'INSCRICAO' };
const detalhe = (gravado: boolean) =>
  dtoComCronograma({
    cronogramaFases: [FASE],
    formularios: gravado ? [GRAVADO] : [],
    regrasDerivacao: [],
  });

describe('Fechamento do cabeçalho de formulário pela página', () => {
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
    const elemento = fixture.debugElement.query(By.directive(FormularioPassoComponent));
    const componente = elemento.componentInstance as FormularioPassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    return { fixture, http, store, gravacao: elemento.injector.get(GravacaoDosFormularios) };
  }

  function prepararRascunho(store: ProcessoSeletivoPage['store']) {
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Formulários'));
    store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO] });
    store.patchObjectSection('formulario', {
      formularios: [
        formularioDoRascunho(inscricaoGravada({ titulo: 'Rascunho preservado' })),
        formularioDoRascunho(inscricaoGravada({ titulo: 'Ainda não gravado' }), {
          codigo: 'OUTRO',
          obrigatorio: false,
        }),
      ],
    });
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function pedidoEsperado(m: ReturnType<typeof montar>, rota: string) {
    await requisicoes.aguardar(rota);
    return m.http.expectOne(rota);
  }

  async function leitura(m: ReturnType<typeof montar>, gravado: boolean) {
    const pedido = await pedidoEsperado(m, ROTA_PROCESSO);
    pedido.flush(detalhe(gravado));
  }

  async function iniciar(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    await leitura(m, false);
    const pedido = await pedidoEsperado(m, ROTA_INSCRICAO);
    return { pedido, avancar };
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
    const { pedido, avancar } = await iniciar(m);
    pedido.error(new ProgressEvent('error'));
    await leitura(m, false);
    await avancar.mock.results[0].value;
    await concluirRepeticao(m, pedido);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, pedido: TestRequest) {
    adicionarRecusa(m);
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    const pagina = m.fixture.componentInstance as unknown as PaginaComRepeticao;
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const repetido = m.http.expectOne(ROTA_INSCRICAO);
    conferirPedido(m, pedido, repetido);
    repetido.flush(null, SEM_CONTEUDO);
    await leitura(m, true);
    await repeticao.mock.results[0].value;
    m.fixture.detectChanges();
    m.http.expectNone((req) => req.method !== 'GET');
  }

  function adicionarRecusa(m: ReturnType<typeof montar>) {
    m.gravacao.recusas.set(
      new Map([
        ['INSCRICAO', distribuirRecusas([{ field: 'titulo', message: 'Recusa anterior' }], {})],
      ]),
    );
  }

  async function normal(m: ReturnType<typeof montar>) {
    manterSoInscricao(m);
    const { pedido, avancar } = await iniciar(m);
    pedido.flush(null, SEM_CONTEUDO);
    await responderPartesRestantes(m);
    await avancar.mock.results[0].value;
    m.http.verify();
    return estado(m);
  }

  function manterSoInscricao(m: ReturnType<typeof montar>) {
    m.store.patchObjectSection('formulario', {
      formularios: [m.store.draft().formulario.formularios[0]],
    });
    m.fixture.detectChanges();
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      gravado: m.store.draft().formulario.formularios[0].gravado,
      recusas: m.gravacao.recusas(),
    };
  }

  async function responderPartesRestantes(m: ReturnType<typeof montar>) {
    for (const rota of [`${ROTA_INSCRICAO}/itens`, `${ROTA_PROCESSO}/referencia-temporal-dados`])
      (await pedidoEsperado(m, rota)).flush(null, SEM_CONTEUDO);
    await leitura(m, true);
  }

  it('marca o cabeçalho relido como gravado, preserva o rascunho e limpa recusas', async () => {
    const caminhoNormal = montar();
    const esperado = await normal(caminhoNormal);
    caminhoNormal.fixture.destroy();
    const m = montar();
    const antes = structuredClone(m.store.draft().formulario.formularios);
    await repetir(m);
    const formularios = m.store.draft().formulario.formularios;
    expect(formularios).toEqual([{ ...antes[0], gravado: true }, antes[1]]);
    expect(m.gravacao.recusas().size).toBe(0);
    expect(estado(m)).toEqual(esperado);
    expect(m.store.aceitaEdicao()).toBe(true);
    conferirCodigoTravado(m);
    m.http.verify();
  });

  function conferirCodigoTravado(m: ReturnType<typeof montar>) {
    const codigo = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[id$="-codigo"]',
    );
    expect(codigo?.readOnly).toBe(true);
  }
});
