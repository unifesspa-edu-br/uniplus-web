import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
import { DesempatePassoComponent } from './wizard/passos/desempate/desempate.component';
import { GravacaoDoDesempate } from './wizard/passos/desempate/gravacao-do-desempate.service';
import { criterio } from './wizard/passos/desempate/desempate.component.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const DESEMPATE = `${DETALHE}/criterios-desempate`;
const CRITERIO = criterio({ regraCodigo: 'DESEMPATE_MAIOR_IDADE', regraVersao: '1' });
const SNAPSHOT = dtoComCronograma({
  criteriosDesempate: [
    { ordem: 1, regra: { codigo: CRITERIO.regraCodigo, versao: '1' }, parametros: {} },
  ],
});
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };

describe('Fechamento do desempate pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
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
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Desempate'));
    store.patchSection('desempate', [CRITERIO]);
    store.classificacao.desempatePendenteDeGravacao.set(true);
    fixture.detectChanges();
    return prepararComponente(fixture, http);
  }

  function prepararComponente(
    fixture: ComponentFixture<ProcessoSeletivoPage>,
    http: HttpTestingController,
  ) {
    const elemento = fixture.debugElement.query(By.directive(DesempatePassoComponent));
    const componente = elemento.componentInstance as DesempatePassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
    return {
      fixture,
      http,
      store: fixture.componentInstance.store,
      gravacao: elemento.injector.get(GravacaoDoDesempate),
    };
  }

  function botao(m: ReturnType<typeof montar>) {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function iniciar(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    const pedido = await pedidoEsperado(m, DESEMPATE);
    return { pedido, avancar };
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      criterios: m.store.classificacao.criteriosDesempateGravados(),
      pendente: m.store.classificacao.desempatePendenteDeGravacao(),
      recusas: m.gravacao.recusasDoCriterio(0),
    };
  }

  async function normal(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.flush(null, SEM_CONTEUDO);
    await avancar.mock.results[0].value;
    return estado(m);
  }

  async function leitura(m: ReturnType<typeof montar>) {
    const pedido = await pedidoEsperado(m, DETALHE);
    pedido.flush(SNAPSHOT);
  }

  function conferirPedido(
    m: ReturnType<typeof montar>,
    original: TestRequest,
    repetida: TestRequest,
  ) {
    expect(repetida.request.body).toEqual(original.request.body);
    expect(repetida.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetida.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
    m.http.expectNone((req) => req.method !== 'GET');
  }

  async function repetir(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.error(new ProgressEvent('error'));
    await leitura(m);
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    const interno = m.gravacao as unknown as { recusas: { set: (valor: unknown) => void } };
    interno.recusas.set(new Map([[0, new Map([['regra', 'Recusado']])]]));
    return concluirRepeticao(m, pedido);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, original: TestRequest) {
    const fechamento = vi.spyOn(
      m.gravacao as unknown as Record<string, () => void>,
      'registrarResposta',
    );
    const repeticao = observarRepeticao(m);
    botao(m).click();
    const pedido = m.http.expectOne(DESEMPATE);
    conferirPedido(m, original, pedido);
    pedido.flush(null, SEM_CONTEUDO);
    await leitura(m);
    await repeticao.mock.results[0].value;
    expect(fechamento).toHaveBeenCalledOnce();
    return estado(m);
  }

  function observarRepeticao(m: ReturnType<typeof montar>) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    return vi.spyOn(pagina, 'repetirGravacao');
  }

  it('conclui o desempate após repetição como no caminho normal', async () => {
    const primeira = montar();
    const esperado = await normal(primeira);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar();
    expect(await repetir(segunda)).toEqual(esperado);
    segunda.http.verify();
  });
});
