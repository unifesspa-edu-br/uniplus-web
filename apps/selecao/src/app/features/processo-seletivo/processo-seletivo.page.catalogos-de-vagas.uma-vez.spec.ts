import { HttpRequest, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  CursosApi,
  ModalidadesApi,
  OfertasCursoApi,
  ReservaDemograficaApi,
} from '@uniplus/shared-data/configuracao';
import {
  RegrasCatalogoApi,
  SELECAO_BASE_PATH,
  TipoRegraCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ProntidaoDaPublicacao } from './wizard/passos/revisao/prontidao-da-publicacao.service';
import { RevisaoPassoComponent } from './wizard/passos/revisao/revisao.component';
import { distribuicao } from './wizard/passos/vagas/distribuicao-de-vagas.testing';

const BASE = 'http://localhost:5000';
const PROCESSO_ID = '01960000-0000-7000-0000-0000000004aa';
const CAMINHOS_DA_DISTRIBUICAO = [
  '/api/configuracao/ofertas-curso',
  '/api/configuracao/cursos',
  '/api/configuracao/modalidades',
  '/api/configuracao/referencias-reserva-demografica',
];
const TIPOS_DA_DISTRIBUICAO: readonly string[] = [
  TipoRegraCodigo.REGRA_DISTRIBUICAO_VAGAS,
  TipoRegraCodigo.REGRA_AJUSTE_DISTRIBUICAO_VAGAS,
];
const TIPOS_DO_PREENCHIMENTO: readonly string[] = [
  TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
  TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
  TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
];
const REGRAS = '/api/selecao/regras-catalogo';
const API_REAIS: readonly unknown[] = [
  OfertasCursoApi,
  CursosApi,
  ModalidadesApi,
  ReservaDemograficaApi,
  RegrasCatalogoApi,
];

function semOsSubstitutosDasApis() {
  return PAGE_PROVIDERS.filter(
    (provedor) => !API_REAIS.includes((provedor as unknown as { provide?: unknown }).provide),
  );
}

describe('ProcessoSeletivoPage: catálogos de Vagas compartilhados', () => {
  let controller: HttpTestingController;
  let fixture: ComponentFixture<ProcessoSeletivoPage>;
  let distribuicaoPedida: number;
  let preenchimentoPedido: number;

  function contar(pedido: HttpRequest<unknown>): void {
    const caminho = new URL(pedido.url).pathname;
    if (CAMINHOS_DA_DISTRIBUICAO.includes(caminho)) {
      distribuicaoPedida += 1;
      return;
    }
    if (caminho !== REGRAS) return;
    const tipo = pedido.params.get('tipo') ?? '';
    if (TIPOS_DA_DISTRIBUICAO.includes(tipo)) distribuicaoPedida += 1;
    if (TIPOS_DO_PREENCHIMENTO.includes(tipo)) preenchimentoPedido += 1;
  }

  function drenar(): void {
    for (const pedido of controller.match(() => true)) {
      contar(pedido.request);
      pedido.flush([]);
    }
  }

  function liberarARevisao(): void {
    const revisao = fixture.debugElement.query(By.directive(RevisaoPassoComponent)).injector;
    const prontidao = revisao.get(ProntidaoDaPublicacao);
    prontidao.erro.set(null);
    prontidao.carregando.set(false);
    prontidao.estrutural.set([]);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    distribuicaoPedida = 0;
    preenchimentoPedido = 0;
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...semOsSubstitutosDasApis(),
        OfertasCursoApi,
        CursosApi,
        ModalidadesApi,
        ReservaDemograficaApi,
        RegrasCatalogoApi,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    semVocabulariosDaRegraDaPagina();
    await TestBed.compileComponents();
    controller = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProcessoSeletivoPage);
    fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  it('abrir a Revisão com as regras do preenchimento ainda sem resposta não cancela nem repete os três GETs', async () => {
    const store = fixture.componentInstance.store;
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const doPreenchimento = (pedido: HttpRequest<unknown>): boolean =>
      new URL(pedido.url).pathname === REGRAS &&
      TIPOS_DO_PREENCHIMENTO.includes(pedido.params.get('tipo') ?? '');
    const emVoo = controller.match(doPreenchimento);
    for (const pedido of controller.match(() => true)) pedido.flush([]);
    expect(emVoo).toHaveLength(3);

    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    liberarARevisao();

    expect(controller.match(doPreenchimento)).toHaveLength(0);
    expect(emVoo.filter((pedido) => pedido.cancelled)).toHaveLength(0);
    for (const pedido of emVoo) pedido.flush([]);
    drenar();
  });

  it('Vagas e oferta fora do padrão na Revisão fazem seis GETs, não doze, e voltar à Revisão não relê as regras do preenchimento', async () => {
    const store = fixture.componentInstance.store;
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    drenar();
    expect(distribuicaoPedida).toBe(6);
    expect(preenchimentoPedido).toBe(3);

    store.patchObjectSection('vagas', {
      ofertas: [distribuicao({ ofertaCursoId: 'oferta-fora', propria: true })],
    });
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    liberarARevisao();
    drenar();
    expect(distribuicaoPedida).toBe(6);
    expect(preenchimentoPedido).toBe(3);

    store.goTo(0);
    fixture.detectChanges();
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    liberarARevisao();
    drenar();
    expect(preenchimentoPedido).toBe(3);
    expect(distribuicaoPedida).toBe(6);
  });
});
