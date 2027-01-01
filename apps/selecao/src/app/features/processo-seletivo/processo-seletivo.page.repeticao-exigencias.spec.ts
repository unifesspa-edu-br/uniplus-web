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
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { GravacaoDoCronograma } from './wizard/passos/cronograma/servicos/gravacao-do-cronograma.service';
import { RecusasDasExigencias } from './wizard/passos/fase/documentos/recusas-das-exigencias.service';
import { FormularioPassoComponent } from './wizard/passos/formulario/formulario.component';
import { GravacaoDasExigenciasDocumentais } from './wizard/shared/exigencias/gravacao-das-exigencias-documentais.service';
import { CadastroInicial } from './wizard/shared/cadastro-inicial.service';
import { GravacaoDosCamposPressupostos } from './wizard/shared/campos-pressupostos.service';
import { dtoComCronograma } from './wizard/shared/hidratacao.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const DOCUMENTOS = `${DETALHE}/documentos-exigidos`;
const DTO = dtoComCronograma({ formularios: [], regrasDerivacao: [] });
type Passo = 'Cronograma' | 'Formulários';

describe('Fechamento dos documentos exigidos pela página', () => {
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

  function montar(passo: Passo) {
    requisicoes = new SinalDeRequisicoes();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(ROTA_FUNDAMENTOS).flush(CATALOGO);
    const store = fixture.componentInstance.store;
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf(passo));
    store.documentosExigidosAguardandoFormulario.set(true);
    fixture.detectChanges();
    return { fixture, http, store };
  }

  function preparar(m: ReturnType<typeof montar>, passo: Passo) {
    const cronograma = injetorDoCronograma(m);
    const formulario = m.fixture.debugElement.query(
      By.directive(FormularioPassoComponent),
    ).injector;
    const injetor = passo === 'Cronograma' ? cronograma : formulario;
    garantirCampos(injetor);
    if (passo === 'Cronograma') prepararCronograma(cronograma.get(GravacaoDoCronograma));
    else prepararFormulario(m);
    return {
      recusas: cronograma.get(RecusasDasExigencias),
      fechamento: observarFechamento(injetor),
    };
  }

  function garantirCampos(injetor: import('@angular/core').Injector): void {
    vi.spyOn(injetor.get(GravacaoDosCamposPressupostos), 'garantirCampos').mockResolvedValue({
      tipo: 'garantidos',
    });
  }

  function injetorDoCronograma(m: ReturnType<typeof montar>) {
    return m.fixture.debugElement.query(By.directive(CronogramaPassoComponent)).injector;
  }

  function observarFechamento(injetor: import('@angular/core').Injector) {
    const fechamento = injetor.get(GravacaoDasExigenciasDocumentais) as unknown as {
      confirmarDocumentos: () => unknown;
    };
    return vi.spyOn(fechamento, 'confirmarDocumentos');
  }

  function prepararCronograma(servico: GravacaoDoCronograma): void {
    const partes = servico as unknown as Record<string, (...args: never[]) => unknown>;
    for (const nome of [
      'gravarFases',
      'recolherIdentificadoresDasFases',
      'gravarEtapas',
      'recolherIdentificadores',
    ])
      vi.spyOn(partes, nome).mockResolvedValue(null);
    vi.spyOn(partes, 'recusaDasOpcoes').mockReturnValue(null);
    const conferencia = (
      servico as unknown as { conferencia: { validar: () => { valid: boolean } } }
    ).conferencia;
    vi.spyOn(conferencia, 'validar').mockReturnValue({ valid: true });
  }

  function prepararFormulario(m: ReturnType<typeof montar>): void {
    const componente = m.fixture.debugElement.query(By.directive(FormularioPassoComponent))
      .componentInstance as FormularioPassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    vi.spyOn(
      m.fixture.debugElement.injector.get(CadastroInicial),
      'definirReferenciaTemporalDados',
    ).mockResolvedValue({ ok: true });
  }

  function botao(m: ReturnType<typeof montar>): HTMLButtonElement {
    const elemento = (m.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.wiz-footer .btn--primary',
    );
    if (!elemento) throw new Error('Botão do rodapé não encontrado');
    return elemento;
  }

  async function ler(m: ReturnType<typeof montar>): Promise<void> {
    const pedido = await pedidoEsperado(m, DETALHE);
    pedido.flush(DTO);
  }

  async function iniciar(m: ReturnType<typeof montar>, passo: Passo) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    if (passo === 'Formulários') {
      await ler(m);
      await ler(m);
    }
    await ler(m);
    const pedido = await pedidoEsperado(m, DOCUMENTOS);
    return { pedido, avancar };
  }

  function estado(m: ReturnType<typeof montar>, recusas: RecusasDasExigencias) {
    return {
      aguardando: m.store.documentosExigidosAguardandoFormulario(),
      documentos: m.store.draft().documentos,
      recusas: recusas.todas(),
      edicao: m.store.aceitaEdicao(),
    };
  }

  async function normal(m: ReturnType<typeof montar>, passo: Passo) {
    const { recusas, fechamento } = preparar(m, passo);
    const { pedido, avancar } = await iniciar(m, passo);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await avancar.mock.results[0].value;
    expect(fechamento).toHaveBeenCalledOnce();
    return estado(m, recusas);
  }

  function conferirRepeticao(
    m: ReturnType<typeof montar>,
    original: TestRequest,
    repetido: TestRequest,
  ): void {
    expect(repetido.request.body).toEqual(original.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      original.request.headers.get('Idempotency-Key'),
    );
    m.http.expectNone((req) => req.method !== 'GET');
  }

  async function iniciarSemResposta(m: ReturnType<typeof montar>, passo: Passo) {
    const { pedido, avancar } = await iniciar(m, passo);
    pedido.error(new ProgressEvent('error'));
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    return pedido;
  }

  async function repetir(m: ReturnType<typeof montar>, passo: Passo) {
    const { recusas, fechamento } = preparar(m, passo);
    const pedido = await iniciarSemResposta(m, passo);
    await concluirRepeticao(m, pedido);
    expect(fechamento).toHaveBeenCalledOnce();
    return estado(m, recusas);
  }

  async function concluirRepeticao(m: ReturnType<typeof montar>, pedido: TestRequest) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    const repeticao = vi.spyOn(pagina, 'repetirGravacao');
    botao(m).click();
    const repetido = m.http.expectOne(DOCUMENTOS);
    conferirRepeticao(m, pedido, repetido);
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await ler(m);
    await repeticao.mock.results[0].value;
  }

  it.each(['Cronograma', 'Formulários'] as const)(
    'conclui documentos de %s como no caminho normal',
    async (passo) => {
      const primeira = montar(passo);
      const esperado = await normal(primeira, passo);
      primeira.http.verify();
      primeira.fixture.destroy();
      const segunda = montar(passo);
      expect(await repetir(segunda, passo)).toEqual(esperado);
      expect(esperado.aguardando).toBe(false);
      expect(esperado.recusas).toEqual([]);
      segunda.http.verify();
    },
  );
});
