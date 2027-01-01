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
import { PROCESSO_COM_ETAPA_GRAVADA } from './wizard/passos/cronograma/cronograma.testing';
import { GravacaoDosCamposPressupostos } from './wizard/shared/campos-pressupostos.service';
import { RecusasDasExigencias } from './wizard/passos/fase/documentos/recusas-das-exigencias.service';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const ALGORITMO = `${DETALHE}/algoritmo-contagem-prazo`;
const FASES = `${DETALHE}/cronograma-fases`;
const ETAPAS = `${DETALHE}/etapas`;
const DOCUMENTOS = `${DETALHE}/documentos-exigidos`;
const CONVENCAO = { codigo: 'CONTAGEM-PRAZO-EXCLUI-DIA-INICIAL', versao: 'v1' };
const SNAPSHOT = dtoComCronograma({ algoritmoContagemPrazo: CONVENCAO });
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };

describe('Fechamento da convenção de contagem pela página', () => {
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
    const injetor = fixture.debugElement.query(By.directive(CronogramaPassoComponent)).injector;
    return { fixture, http, store: fixture.componentInstance.store, injetor };
  }

  function prepararRascunho(
    fixture: import('@angular/core/testing').ComponentFixture<ProcessoSeletivoPage>,
  ) {
    const store = fixture.componentInstance.store;
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Cronograma'));
    store.patchObjectSection('cronograma', {
      algoritmoContagemCodigo: CONVENCAO.codigo,
      algoritmoContagemVersao: CONVENCAO.versao,
    });
    fixture.detectChanges();
  }

  function preparar(m: ReturnType<typeof montar>) {
    const servico = m.injetor.get(GravacaoDoCronograma);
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
    preparar(m);
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    await responderPartesAnteriores(m);
    const pedido = await pedidoEsperado(m, ALGORITMO);
    expect(pedido.request.body).toEqual(CONVENCAO);
    return { pedido, avancar };
  }

  async function responderPartesAnteriores(m: ReturnType<typeof montar>) {
    for (const rota of [FASES, ETAPAS, DETALHE, DETALHE, DOCUMENTOS]) {
      const pedido = await pedidoEsperado(m, rota);
      if (rota === DETALHE) pedido.flush({ ...PROCESSO_COM_ETAPA_GRAVADA, etapas: [] });
      else pedido.flush(null, SEM_CONTEUDO);
    }
  }

  function estado(m: ReturnType<typeof montar>) {
    m.fixture.detectChanges();
    const seletor = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#cr-algoritmo-contagem',
    );
    if (!seletor) throw new Error('Seletor da convenção não encontrado');
    return {
      gravado: m.store.algoritmoGravado(),
      opcoes: [...seletor.options].map((opcao) => opcao.value),
      recusas: m.injetor.get(RecusasDasExigencias).todas(),
      edicao: m.store.aceitaEdicao(),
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
    m.http.expectNone((req) => req.method !== 'GET');
  }

  async function repetir(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.error(new ProgressEvent('error'));
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    return concluirRepeticao(m, pedido);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, original: TestRequest) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const pedido = m.http.expectOne(ALGORITMO);
    conferirPedido(m, original, pedido);
    pedido.flush(null, SEM_CONTEUDO);
    const leitura = await pedidoEsperado(m, DETALHE);
    m.http.expectNone((req) => req.method !== 'GET');
    leitura.flush(SNAPSHOT);
    await repeticao.mock.results[0].value;
    return estado(m);
  }

  it('conclui a convenção repetida como no caminho normal', async () => {
    const primeira = montar();
    const esperado = await normal(primeira);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar();
    expect(await repetir(segunda)).toEqual(esperado);
    expect(esperado.gravado).toBe(true);
    expect(esperado.opcoes).not.toContain('');
    expect(esperado.recusas).toEqual([]);
    segunda.http.verify();
  });
});
