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
  OrigemCandidatosCodigo,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS } from './processo-seletivo.page.testing';
import { FormulaPassoComponent } from './wizard/passos/formula/formula.component';
import { EliminacaoPassoComponent } from './wizard/passos/eliminacao/eliminacao.component';
import { GravacaoDaClassificacao } from './wizard/passos/classificacao/gravacao-da-classificacao.service';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const CLASSIFICACAO = `${DETALHE}/classificacao`;
const OPCOES = `${DETALHE}/fatos/EDICAO_ENEM/opcoes`;
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
type Passo = 'Fórmula e precisão' | 'Eliminação';
type Recurso = 'classificacao' | 'opcoesDeclaradas';

const EDICOES = [
  { codigo: '2025', ordem: 1 },
  { codigo: '2026', ordem: 2 },
];

function detalhe(comEnem: boolean) {
  return dtoComCronograma({
    classificacao: { resolucaoPesoAreaEnem: null, quadroPesoAreaEnem: [] },
    opcoesDeclaradas: comEnem ? [{ fatoCodigo: 'EDICAO_ENEM', opcoes: EDICOES }] : [],
  });
}

describe('Fechamento da classificação pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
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
    }).compileComponents();
  });

  async function pedidoEsperado(m: ReturnType<typeof montar>, rota: string) {
    await requisicoes.aguardar(rota);
    return m.http.expectOne(rota);
  }

  function montar(passo: Passo, recurso: Recurso) {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    preparar(store, passo, recurso);
    fixture.detectChanges();
    const gravacao = prepararComponente(fixture, passo);
    return { fixture, http, store, gravacao };
  }

  function prepararComponente(
    fixture: import('@angular/core/testing').ComponentFixture<ProcessoSeletivoPage>,
    passo: Passo,
  ) {
    const tipo = passo === 'Eliminação' ? EliminacaoPassoComponent : FormulaPassoComponent;
    const elemento = fixture.debugElement.query(By.directive(tipo));
    const componente = elemento.componentInstance as FormulaPassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
    return elemento.injector.get(GravacaoDaClassificacao);
  }

  function preparar(store: ProcessoSeletivoPage['store'], passo: Passo, recurso: Recurso) {
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf(passo));
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    prepararRascunho(store, recurso);
  }

  function prepararRascunho(store: ProcessoSeletivoPage['store'], recurso: Recurso) {
    store.patchObjectSection('classificacao', {
      regraCalculoCodigo: 'CLASSIFICACAO_IMPORTADA',
      regraCalculoVersao: '1.0',
      regraOrdemAlocacaoCodigo: 'ALOCACAO-PRIMEIRA-OPCAO-PRIORITARIA',
      regraOrdemAlocacaoVersao: '1.0',
      baseadoEmEnem: recurso === 'opcoesDeclaradas',
      edicoesEnem: ['2025', '2026'],
      regrasEliminacao: [],
    });
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function leitura(m: ReturnType<typeof montar>, comEnem: boolean) {
    const pedido = await pedidoEsperado(m, DETALHE);
    pedido.flush(detalhe(comEnem));
  }

  async function iniciar(m: ReturnType<typeof montar>, recurso: Recurso) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    const classificacao = await pedidoEsperado(m, CLASSIFICACAO);
    if (recurso === 'classificacao') return { pedido: classificacao, avancar };
    classificacao.flush(null, SEM_CONTEUDO);
    const pedido = await pedidoEsperado(m, OPCOES);
    return { pedido, avancar };
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      gravada: m.store.classificacao.gravada(),
      edicoes: m.store.classificacao.edicoesGravadas(),
      recusas: m.store.classificacao.recusasPorCampoDaEliminacao(),
      catalogo: m.store.classificacao.recusasDoCatalogo(),
      recusaEdicoes: m.store.classificacao.recusaDasEdicoesDoEnem(),
    };
  }

  async function normal(m: ReturnType<typeof montar>, recurso: Recurso) {
    const { pedido, avancar } = await iniciar(m, recurso);
    pedido.flush(null, SEM_CONTEUDO);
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

  async function repetir(m: ReturnType<typeof montar>, recurso: Recurso) {
    const { pedido, avancar } = await iniciar(m, recurso);
    pedido.error(new ProgressEvent('error'));
    if (recurso === 'classificacao') await leitura(m, false);
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    if (recurso === 'classificacao') {
      m.store.classificacao.recusasPorCampoDaEliminacao.set(new Map([['0.minimo', 'Recusado']]));
    }
    return concluirRepeticao(m, recurso, pedido);
  }

  async function concluirRepeticao(
    m: ReturnType<typeof montar>,
    recurso: Recurso,
    original: TestRequest,
  ) {
    const metodo = recurso === 'classificacao' ? 'registrarGravacaoConcluida' : 'edicoesAceitas';
    const fechamento = vi.spyOn(m.gravacao as unknown as Record<string, () => void>, metodo);
    const repeticao = observarRepeticao(m);
    enviarRepeticao(m, recurso, original);
    await leitura(m, recurso === 'opcoesDeclaradas');
    await repeticao.mock.results[0].value;
    expect(fechamento).toHaveBeenCalledOnce();
    return estado(m);
  }

  function enviarRepeticao(m: ReturnType<typeof montar>, recurso: Recurso, original: TestRequest) {
    botao(m).click();
    const pedido = m.http.expectOne(recurso === 'classificacao' ? CLASSIFICACAO : OPCOES);
    conferirPedido(m, original, pedido);
    pedido.flush(null, SEM_CONTEUDO);
  }

  function observarRepeticao(m: ReturnType<typeof montar>) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    return vi.spyOn(pagina, 'repetirGravacao');
  }

  it.each([
    ['Fórmula e precisão', 'classificacao'],
    ['Eliminação', 'classificacao'],
    ['Fórmula e precisão', 'opcoesDeclaradas'],
    ['Eliminação', 'opcoesDeclaradas'],
  ] as const)('conclui %s após repetir %s como no caminho normal', async (passo, recurso) => {
    const primeira = montar(passo, recurso);
    const esperado = await normal(primeira, recurso);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar(passo, recurso);
    expect(await repetir(segunda, recurso)).toEqual(esperado);
    segunda.http.verify();
  });
});
