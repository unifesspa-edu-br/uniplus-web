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
  FormulariosDoProcessoApi,
  CronogramaDoProcessoApi,
  OrigemCandidatosCodigo,
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
  VagasDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { CatalogoDeDados } from './wizard/passos/cronograma/catalogos/catalogo-de-dados.service';
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { GravacaoDoCronograma } from './wizard/passos/cronograma/servicos/gravacao-do-cronograma.service';
import { RecusasDasExigencias } from './wizard/passos/fase/documentos/recusas-das-exigencias.service';
import { EstadoDoPassoDeVagas } from './wizard/passos/vagas/servicos/estado-do-passo-de-vagas';
import {
  CATALOGO as DADOS,
  formularioDoRascunho,
  exigenciaCom,
  rascunhoCom,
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
import { VagasPassoComponent } from './wizard/passos/vagas/vagas.component';
import { distribuicao, declararUmaOpcaoJaGravada } from './wizard/passos/vagas/vagas.testing';
import { DISTRIBUICAO, dtoComCronograma } from './wizard/shared/hidratacao.testing';
import { faseDoServidor } from './wizard/shared/cronograma-do-servidor.testing';

const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const FASE = {
  ...faseDoServidor(),
  id: 'F-INSCRICAO',
  codigo: 'INSCRICAO',
  tipoFase: { ...faseDoServidor().tipoFase, coletaInscricao: true },
};
const DISTRIBUICAO_COM_REGRA = {
  ...DISTRIBUICAO,
  modalidades: [
    {
      ...DISTRIBUICAO.modalidades[0],
      regraDeAplicabilidade: [[{ dado: 'RENDA_FAMILIAR', operador: 'IGUAL', valor: true }]],
    },
  ],
};
const detalhe = (criado: boolean) =>
  dtoComCronograma({
    cronogramaFases: [FASE],
    formularios: criado ? [GRAVADO] : [],
    regrasDerivacao: [],
    distribuicaoVagas: [DISTRIBUICAO_COM_REGRA],
    opcoesDeCurso: { numero: 1, indicaCursoDaListaDeEspera: false },
  });

describe('Cabeçalho dos campos pressupostos pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        FormulariosDoProcessoApi,
        VagasDoProcessoApi,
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

  function montar(passo: 'Vagas' | 'Cronograma' = 'Vagas') {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    prepararStore(store, passo);
    fixture.detectChanges();
    preparar(fixture);
    if (passo === 'Cronograma') prepararCronograma(fixture);
    return { fixture, http, store };
  }

  function prepararStore(store: ProcessoSeletivoPage['store'], passo: 'Vagas' | 'Cronograma') {
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf(passo));
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO] });
    store.patchObjectSection('formulario', {
      formularios: [formularioDoRascunho(conteudoInicial())],
    });
    store.patchObjectSection('vagas', { ofertas: [distribuicao('oferta-1')] });
    declararUmaOpcaoJaGravada(store);
    if (passo === 'Cronograma') prepararExigencia(store);
  }

  function prepararExigencia(store: ProcessoSeletivoPage['store']) {
    const exigencia = exigenciaCom('documento', [
      { dado: 'RENDA_FAMILIAR', operador: 'IGUAL', valor: '1' },
    ]);
    store.patchSection('documentos', rascunhoCom({ ...exigencia, faseCodigo: 'INSCRICAO' }));
  }

  function prepararCronograma(
    fixture: ReturnType<typeof TestBed.createComponent<ProcessoSeletivoPage>>,
  ) {
    const servico = fixture.debugElement
      .query(By.directive(CronogramaPassoComponent))
      .injector.get(GravacaoDoCronograma);
    prepararPartes(servico);
    const conferencia = (
      servico as unknown as { conferencia: { validar: () => { valid: boolean } } }
    ).conferencia;
    vi.spyOn(conferencia, 'validar').mockReturnValue({ valid: true });
  }

  function prepararPartes(servico: GravacaoDoCronograma) {
    const partes = servico as unknown as Record<string, (...args: never[]) => unknown>;
    for (const nome of [
      'gravarFases',
      'recolherIdentificadoresDasFases',
      'gravarEtapas',
      'recolherIdentificadores',
    ])
      vi.spyOn(partes, nome).mockResolvedValue(null);
    vi.spyOn(partes, 'recusaDasOpcoes').mockReturnValue(null);
  }

  function preparar(fixture: ReturnType<typeof TestBed.createComponent<ProcessoSeletivoPage>>) {
    const elemento = fixture.debugElement.query(By.directive(VagasPassoComponent));
    const componente = elemento.componentInstance as VagasPassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
    const catalogo = fixture.debugElement.injector.get(CatalogoDeDados);
    vi.spyOn(catalogo, 'dados').mockReturnValue(DADOS);
    vi.spyOn(catalogo, 'carregando').mockReturnValue(false);
    vi.spyOn(catalogo, 'erro').mockReturnValue(null);
  }

  function botao(m: ReturnType<typeof montar>) {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function pedido(m: ReturnType<typeof montar>, rota: string) {
    return pedidoEsperado(m, rota);
  }

  async function iniciar(m: ReturnType<typeof montar>, passo: 'Vagas' | 'Cronograma') {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    if (passo === 'Vagas') {
      (await pedido(m, `${ROTA_PROCESSO}/distribuicao-vagas`)).flush(null, SEM_CONTEUDO);
      (await pedido(m, `${ROTA_PROCESSO}/opcoes-de-curso`)).flush(null, SEM_CONTEUDO);
    }
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(false));
    return { original: await pedido(m, ROTA_INSCRICAO), avancar };
  }

  async function normal(m: ReturnType<typeof montar>, passo: 'Vagas' | 'Cronograma') {
    const { original, avancar } = await iniciar(m, passo);
    original.flush(null, SEM_CONTEUDO);
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(true));
    (await pedido(m, ROTA_INSCRICAO)).flush(null, SEM_CONTEUDO);
    (await pedido(m, `${ROTA_INSCRICAO}/itens`)).flush(null, SEM_CONTEUDO);
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(true));
    await avancar.mock.results[0].value;
    return estado(m);
  }

  function estado(m: ReturnType<typeof montar>) {
    const vagas = m.fixture.debugElement.query(By.directive(VagasPassoComponent)).injector;
    const cronograma = m.fixture.debugElement.query(
      By.directive(CronogramaPassoComponent),
    ).injector;
    return {
      gravado: m.store.draft().formulario.formularios[0].gravado,
      recusaVagas: vagas.get(EstadoDoPassoDeVagas).recusaDaApiNasOpcoes(),
      recusasExigencias: cronograma.get(RecusasDasExigencias).todas(),
    };
  }

  function conferir(original: TestRequest, repetido: TestRequest) {
    expect(repetido.request.body).toEqual(original.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
  }

  async function repetir(m: ReturnType<typeof montar>, passo: 'Vagas' | 'Cronograma') {
    const { original, avancar } = await iniciar(m, passo);
    original.error(new ProgressEvent('error'));
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    await concluirRepeticao(m, original);
    return estado(m);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, original: TestRequest) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const repetido = await pedido(m, ROTA_INSCRICAO);
    conferir(original, repetido);
    m.http.expectNone((req) => req.method !== 'GET');
    repetido.flush(null, SEM_CONTEUDO);
    (await pedido(m, ROTA_PROCESSO)).flush(detalhe(true));
    await repeticao.mock.results[0].value;
    m.http.expectNone((req) => req.method !== 'GET');
  }

  it.each(['Vagas', 'Cronograma'] as const)(
    'projeta o cabeçalho criado por %s como na gravação normal',
    async (passo) => {
      const primeira = montar(passo);
      const esperado = await normal(primeira, passo);
      expect(esperado.gravado).toBe(true);
      expect(esperado.recusaVagas).toBeNull();
      expect(esperado.recusasExigencias).toEqual([]);
      primeira.http.verify();
      primeira.fixture.destroy();
      const segunda = montar(passo);
      expect(await repetir(segunda, passo)).toEqual(esperado);
      expect(segunda.store.aceitaEdicao()).toBe(true);
      segunda.http.verify();
    },
  );
});
