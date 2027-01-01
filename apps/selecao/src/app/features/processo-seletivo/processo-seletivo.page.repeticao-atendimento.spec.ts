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
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ProcessosSeletivosApi, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { AtendimentoPassoComponent } from './wizard/passos/atendimento/atendimento.component';
import {
  BASE,
  PROCESSO_ID,
  RECURSOS,
  ROTA_ATENDIMENTO,
  responderCatalogos,
} from './wizard/passos/atendimento/atendimento.component.testing';
import { CATALOGO, ROTA_FUNDAMENTOS } from './wizard/passos/pagamento/pagamento.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const ATENDIMENTO_GRAVADO = {
  id: 'atendimento-gravado',
  condicoes: [],
  recursos: [
    {
      id: 'recurso-gravado',
      recursoOrigemId: RECURSOS[0].id,
      recursoCodigo: 'LEDOR',
      recursoNome: 'Ledor',
    },
  ],
  tiposDeficiencia: [],
};

describe('Fechamento de Atendimento pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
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
    fixture.componentInstance.store.processoSeletivoId.set(PROCESSO_ID);
    fixture.componentInstance.store.goTo(ROTULOS_DOS_PASSOS.indexOf('Atend. especial'));
    fixture.detectChanges();
    responderCatalogos(http);
    fixture.detectChanges();
    return preparar(fixture, http);
  }

  function preparar(
    fixture: ReturnType<typeof TestBed.createComponent<ProcessoSeletivoPage>>,
    http: HttpTestingController,
  ) {
    const componente = fixture.debugElement.query(By.directive(AtendimentoPassoComponent))
      .componentInstance as AtendimentoPassoComponent;
    componente.catalogos.recursos.set(RECURSOS);
    componente.toggleRecurso(RECURSOS[0], true);
    fixture.detectChanges();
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
    const pedido = await pedidoEsperado(m, ROTA_ATENDIMENTO);
    return { pedido, avancar };
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      atendimento: m.store.draft().atendimento,
      recusas: m.componente.recusas(),
      erro: m.componente.erroDeGravacao(),
    };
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
    expect(m.componente.erroDeGravacao()).toBeTruthy();
    m.componente.recusas.set(new Map([['recursoids', ['Recusado']]]));
    await concluirRepeticao(m, pedido);
    return estado(m);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, original: TestRequest) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const pedido = m.http.expectOne(ROTA_ATENDIMENTO);
    conferirPedido(m, original, pedido);
    pedido.flush(null, SEM_CONTEUDO);
    const leitura = await pedidoEsperado(m, DETALHE);
    leitura.flush(dtoComCronograma({ atendimentoEspecializado: ATENDIMENTO_GRAVADO }));
    await repeticao.mock.results[0].value;
    expect(m.store.aceitaEdicao()).toBe(true);
    expect(m.store.releituraPendente()).toBe(false);
  }

  it('conclui Atendimento após repetição como no caminho normal', async () => {
    const primeira = montar();
    const esperado = await normal(primeira);
    expect(esperado.atendimento.recursos).toEqual([{ id: RECURSOS[0].id, nome: 'Ledor' }]);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar();
    expect(await repetir(segunda)).toEqual(esperado);
    segunda.http.verify();
  });
});
