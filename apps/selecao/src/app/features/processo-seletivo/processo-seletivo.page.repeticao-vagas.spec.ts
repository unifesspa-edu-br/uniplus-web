import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ProcessosSeletivosApi,
  SELECAO_BASE_PATH,
  VagasDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS } from './processo-seletivo.page.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { TipoProcessoPassoComponent } from './wizard/passos/tipo-processo/tipo-processo.component';
import { IdentificacaoPassoComponent } from './wizard/passos/identificacao/identificacao.component';
import { PagamentoPassoComponent } from './wizard/passos/pagamento/pagamento.component';
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { FormulaPassoComponent } from './wizard/passos/formula/formula.component';
import { FadaPassoComponent } from './wizard/passos/fada/fada.component';
import { DesempatePassoComponent } from './wizard/passos/desempate/desempate.component';
import { EliminacaoPassoComponent } from './wizard/passos/eliminacao/eliminacao.component';
import { AtendimentoPassoComponent } from './wizard/passos/atendimento/atendimento.component';
import { ProvaPresencialPassoComponent } from './wizard/passos/prova-presencial/prova-presencial.component';
import { FormularioPassoComponent } from './wizard/passos/formulario/formulario.component';
import { RevisaoPassoComponent } from './wizard/passos/revisao/revisao.component';
import { VagasPassoComponent } from './wizard/passos/vagas/vagas.component';
import { CascataRemanejamentoComponent } from './wizard/passos/vagas/cascata-remanejamento.component';
import { EstadoDoPassoDeVagas } from './wizard/passos/vagas/servicos/estado-do-passo-de-vagas';
import { ROTA_PROCESSO_LIDO_TESTE } from './wizard/passos/vagas/vagas.cascata.testing';
import { distribuicao, declararUmaOpcaoJaGravada } from './wizard/passos/vagas/vagas.testing';
import {
  BASE,
  CATALOGO,
  PROCESSO_ID,
  ROTA_FUNDAMENTOS,
} from './wizard/passos/pagamento/pagamento.testing';
import { DISTRIBUICAO, dtoComCronograma } from './wizard/shared/hidratacao.testing';

const PASSOS_SEM_TELA: readonly Type<unknown>[] = [
  TipoProcessoPassoComponent,
  IdentificacaoPassoComponent,
  PagamentoPassoComponent,
  CronogramaPassoComponent,
  FormulaPassoComponent,
  FadaPassoComponent,
  DesempatePassoComponent,
  EliminacaoPassoComponent,
  AtendimentoPassoComponent,
  ProvaPresencialPassoComponent,
  FormularioPassoComponent,
  RevisaoPassoComponent,
];

function desenharSomenteOPassoDeVagas(): void {
  // Desenhar os outros passos consome tempo, mas este fluxo não usa suas telas.
  for (const passo of PASSOS_SEM_TELA) TestBed.overrideTemplate(passo, '');
}

const DETALHE = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const DISTRIBUICAO_URL = `${DETALHE}/distribuicao-vagas`;
const OPCOES_URL = `${DETALHE}/opcoes-de-curso`;
const CASCATA_URL = `${DETALHE}/cascata-remanejamento`;
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const SNAPSHOT = dtoComCronograma({
  distribuicaoVagas: [
    {
      ...DISTRIBUICAO,
      modalidades: [{ ...DISTRIBUICAO.modalidades[0], regraDeAplicabilidade: [] }],
    },
  ],
  opcoesDeCurso: { numero: 1, indicaCursoDaListaDeEspera: false },
});

describe('Fechamento da distribuição de vagas pela página', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ProcessosSeletivosApi,
        VagasDoProcessoApi,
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
    desenharSomenteOPassoDeVagas();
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
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Vagas'));
    store.patchObjectSection('vagas', { ofertas: [distribuicao('oferta-1')] });
    declararUmaOpcaoJaGravada(store);
    fixture.detectChanges();
    return preparar(fixture, http);
  }

  function preparar(fixture: ComponentFixture<ProcessoSeletivoPage>, http: HttpTestingController) {
    const elemento = fixture.debugElement.query(By.directive(VagasPassoComponent));
    const componente = elemento.componentInstance as VagasPassoComponent;
    vi.spyOn(componente, 'validar').mockReturnValue({ valid: true });
    vi.spyOn(componente, 'confirmacaoDeGravacao').mockReturnValue(null);
    const cascata = elemento.query(By.directive(CascataRemanejamentoComponent))
      .componentInstance as CascataRemanejamentoComponent;
    return {
      fixture,
      http,
      store: fixture.componentInstance.store,
      cascata,
      estado: elemento.injector.get(EstadoDoPassoDeVagas),
    };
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

  async function iniciar(m: ReturnType<typeof montar>) {
    const avancar = vi.spyOn(m.fixture.componentInstance, 'nextOrPublish');
    botao(m).click();
    const pedido = await pedidoEsperado(m, DISTRIBUICAO_URL);
    return { pedido, avancar };
  }

  function estado(m: ReturnType<typeof montar>) {
    return {
      regras: m.store.oferta.regrasDasModalidades(),
      opcoes: m.store.opcoesDeCursoGravadas(),
      defasadas: m.store.vagasGravadasDefasadas(),
      recusa: m.estado.recusaDaApiNasOpcoes(),
      recusaCascata: m.cascata.seletor.recusaDaApi(),
      cascataNoServidor: m.cascata.existeNoServidor(),
    };
  }

  async function leitura(m: ReturnType<typeof montar>) {
    const pedido = await pedidoEsperado(m, ROTA_PROCESSO_LIDO_TESTE);
    pedido.flush(SNAPSHOT);
  }

  async function normal(m: ReturnType<typeof montar>) {
    const { pedido, avancar } = await iniciar(m);
    pedido.flush(null, SEM_CONTEUDO);
    (await pedidoEsperado(m, OPCOES_URL)).flush(null, SEM_CONTEUDO);
    await leitura(m);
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
    m.estado.recusaDaApiNasOpcoes.set({ numero: '1', ofertas: 1, texto: 'Recusado' });
    m.cascata.seletor.marcarRecusa('Recusado');
    return concluir(m, pedido);
  }

  async function concluir(m: ReturnType<typeof montar>, original: TestRequest) {
    const repeticao = observarRepeticao(m);
    botao(m).click();
    const pedido = m.http.expectOne(original.request.url);
    conferirPedido(m, original, pedido);
    pedido.flush(null, SEM_CONTEUDO);
    await leitura(m);
    await repeticao.mock.results[0].value;
    m.http.expectNone((req) => req.method !== 'GET');
    expect(m.store.aceitaEdicao()).toBe(true);
    m.fixture.detectChanges();
    expect((m.fixture.nativeElement as HTMLElement).textContent).toContain('Ampla concorrência');
    return estado(m);
  }

  function observarRepeticao(m: ReturnType<typeof montar>) {
    const pagina = m.fixture.componentInstance as unknown as {
      repetirGravacao: () => Promise<void>;
    };
    return vi.spyOn(pagina, 'repetirGravacao');
  }

  it('conclui a distribuição repetida com a projeção e as recusas do caminho normal', async () => {
    const primeira = montar();
    const esperado = await normal(primeira);
    expect(esperado.regras).toEqual([
      { codigo: 'AC', nome: 'Ampla concorrência', descricao: null, regra: [] },
    ]);
    primeira.http.verify();
    primeira.fixture.destroy();
    const segunda = montar();
    expect(await repetir(segunda)).toEqual(esperado);
    segunda.http.verify();
  });

  async function chegarAoRecurso(m: ReturnType<typeof montar>, recurso: 'opcoes' | 'cascata') {
    if (recurso === 'cascata') m.cascata.existeNoServidor.set(true);
    const inicio = await iniciar(m);
    inicio.pedido.flush(null, SEM_CONTEUDO);
    const opcoes = await pedidoEsperado(m, OPCOES_URL);
    if (recurso === 'opcoes') return { ...inicio, pedido: opcoes };
    opcoes.flush(null, SEM_CONTEUDO);
    const pedido = await pedidoEsperado(m, CASCATA_URL);
    return { ...inicio, pedido };
  }

  async function caminhoNormal(m: ReturnType<typeof montar>, recurso: 'opcoes' | 'cascata') {
    const { pedido, avancar } = await chegarAoRecurso(m, recurso);
    pedido.flush(null, SEM_CONTEUDO);
    await leitura(m);
    await avancar.mock.results[0].value;
    return estado(m);
  }

  async function caminhoRepetido(m: ReturnType<typeof montar>, recurso: 'opcoes' | 'cascata') {
    const { pedido, avancar } = await chegarAoRecurso(m, recurso);
    pedido.error(new ProgressEvent('error'));
    if (recurso === 'cascata') await leitura(m);
    await avancar.mock.results[0].value;
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');
    if (recurso === 'opcoes') m.store.opcoesDeCursoGravadas.set(null);
    m.estado.recusaDaApiNasOpcoes.set({ numero: '1', ofertas: 1, texto: 'Recusado' });
    m.cascata.seletor.marcarRecusa('Recusado');
    return concluir(m, pedido);
  }

  it.each(['opcoes', 'cascata'] as const)(
    'conclui %s com o estado e as recusas do caminho normal',
    async (recurso) => {
      const primeira = montar();
      const esperado = await caminhoNormal(primeira, recurso);
      expect(esperado.opcoes).toBe(1);
      expect(esperado.cascataNoServidor).toBe(false);
      primeira.http.verify();
      primeira.fixture.destroy();
      const segunda = montar();
      expect(await caminhoRepetido(segunda, recurso)).toEqual(esperado);
      segunda.http.verify();
    },
  );
});
