import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, afterNextRender, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject } from 'rxjs';
import { apiOk, apiResultInterceptor, type ApiResult } from '@uniplus/shared-core/http';
import {
  CategoriasDocumentoApi,
  CONFIGURACAO_BASE_PATH,
  DadosCandidatoApi,
  PrecedenciasFaseApi,
  TermosConsentimentoApi,
  TiposBancaApi,
  TiposDeDecisaoApi,
  TiposDeFaseApi,
  TiposDocumentoApi,
  TiposEtapaApi,
  VocabulariosDeConfiguracaoApi,
  type DadoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import {
  MotivosDeDecisaoApi,
  OpcoesDoRecursoApi,
  RegrasCatalogoApi,
  VocabulariosDaComprovacaoApi,
} from '@uniplus/shared-data/selecao';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { DadosDoDesempate } from '../../desempate/dados-do-desempate.service';
import { DADOS } from '../../desempate/desempate.component.testing';
import { CatalogosDoFormulario } from '../../formulario/servicos/catalogos-do-formulario.service';
import { RESPOSTA_DO_VOCABULARIO } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { provideSubclassificacoesDosMotivos } from '../../../shared/motivos/subclassificacoes-dos-motivos-da-api.testing';
import { CatalogoDosFormatosPermitidos } from './catalogo-dos-formatos-permitidos.service';
import { CATALOGOS_DO_CRONOGRAMA } from './catalogos-do-cronograma';
import { CatalogoDeDados } from './catalogo-de-dados.service';
import { pagina } from './catalogos.testing';
import { SituacaoDosCatalogosDoCronograma } from './situacao-dos-catalogos-do-cronograma.service';

const BASE = 'http://localhost:5000';
const ROTA_DADOS = `${BASE}/api/configuracao/dados-candidato`;
const PROBLEMA = {
  type: 'about:blank',
  title: 'Catálogo indisponível',
  status: 500,
  code: 'falha',
  traceId: 'teste',
};
const ERRO_DO_SERVIDOR = {
  status: 500,
  statusText: 'Erro',
  headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
};

interface Consumidores {
  readonly desempate: DadosDoDesempate;
  readonly formulario: CatalogosDoFormulario;
  readonly cronograma: CatalogoDeDados;
}

function montarComHttp(): Consumidores {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      CatalogoDeDados,
      DadosDoDesempate,
      CatalogosDoFormulario,
      { provide: TermosConsentimentoApi, useValue: {} },
      { provide: VocabulariosDeConfiguracaoApi, useValue: {} },
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
    ],
  });
  return {
    desempate: TestBed.inject(DadosDoDesempate),
    formulario: TestBed.inject(CatalogosDoFormulario),
    cronograma: TestBed.inject(CatalogoDeDados),
  };
}

async function atualizar(): Promise<void> {
  TestBed.inject(ApplicationRef).tick();
  await new Promise((resolver) => setTimeout(resolver));
  TestBed.inject(ApplicationRef).tick();
}

describe('dados do candidato compartilhados', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('Desempate, Formulário e cronograma fazem um só GET e mostram os mesmos dados', () => {
    const { desempate, formulario, cronograma } = montarComHttp();
    const controller = TestBed.inject(HttpTestingController);

    desempate.carregar();
    formulario.carregarCatalogo();
    cronograma.carregar();
    const pedidos = controller.match((r) => r.url === ROTA_DADOS);
    expect(pedidos).toHaveLength(1);
    pedidos[0]?.flush(DADOS);

    expect(cronograma.dados().length).toBe(DADOS.length);
    expect(formulario.catalogo()).toEqual(cronograma.dados());
    expect(desempate.escolhiveis().length).toBeGreaterThan(0);
    expect(desempate.porCodigo().has('RENDA_PER_CAPITA')).toBe(true);
    controller.verify();
  });

  it('na falha cada parte mostra seu texto, e tentar por uma limpa as três com um GET', async () => {
    const { desempate, formulario, cronograma } = montarComHttp();
    const controller = TestBed.inject(HttpTestingController);
    desempate.carregar();
    formulario.carregarCatalogo();
    cronograma.carregar();
    const pedidos = controller.match((r) => r.url === ROTA_DADOS);
    expect(pedidos).toHaveLength(1);
    pedidos[0]?.flush(PROBLEMA, ERRO_DO_SERVIDOR);
    await atualizar();

    expect(cronograma.erro()).toBe('Catálogo indisponível');
    expect(formulario.catalogoErro()).toBe(
      'Catálogo indisponível Sem esses dados não é possível acrescentar campos nem declarar condições.',
    );
    expect(desempate.leitura.mensagem()).toBe(
      'Catálogo indisponível Sem esses dados, um critério que cita um dado do candidato aparece como desconhecido e a gravação do passo é recusada.',
    );

    desempate.leitura.tentar();
    const novas = controller.match((r) => r.url === ROTA_DADOS);
    expect(novas).toHaveLength(1);
    novas[0]?.flush(DADOS);
    await atualizar();

    expect(cronograma.erro()).toBeNull();
    expect(formulario.catalogoErro()).toBeNull();
    expect(desempate.falha()).toBeNull();
    expect(desempate.lido()).toBe(true);
    expect(desempate.leitura.visivel()).toBe(false);
    controller.verify();
  });

  it('descarta a resposta antiga que chega depois de recarregar', () => {
    const respostas: Subject<ApiResult<readonly DadoDoCatalogoDto[]>>[] = [];
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        CatalogoDeDados,
        DadosDoDesempate,
        CatalogosDoFormulario,
        { provide: TermosConsentimentoApi, useValue: {} },
        { provide: VocabulariosDeConfiguracaoApi, useValue: {} },
        {
          provide: DadosCandidatoApi,
          useValue: {
            listar: () => {
              const resposta = new Subject<ApiResult<readonly DadoDoCatalogoDto[]>>();
              respostas.push(resposta);
              return resposta;
            },
          },
        },
      ],
    });
    const desempate = TestBed.inject(DadosDoDesempate);
    const cronograma = TestBed.inject(CatalogoDeDados);

    desempate.carregar();
    cronograma.recarregar();
    respostas[1]?.next(apiOk(DADOS, 200, new HttpHeaders()));
    respostas[0]?.next(apiOk(DADOS.slice(0, 1), 200, new HttpHeaders()));

    expect(cronograma.dados().length).toBe(DADOS.length);
    expect(desempate.escolhiveis().length).toBeGreaterThan(0);
  });
});

describe('foco na nova tentativa dos dados compartilhados', () => {
  let controller: HttpTestingController;
  let desempate: DadosDoDesempate;
  let situacao: SituacaoDosCatalogosDoCronograma;
  let titulo: HTMLElement;
  let subtitulo: HTMLElement;
  let botao: HTMLButtonElement;
  let appRef: ApplicationRef;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...CATALOGOS_DO_CRONOGRAMA,
        provideSubclassificacoesDosMotivos(),
        DadosDoDesempate,
        { provide: ProcessoSeletivoStore, useValue: { emConsulta: signal(false) } },
        { provide: CatalogoDosFormatosPermitidos, useValue: { carregar: vi.fn() } },
        { provide: AnuncioDaConclusao, useValue: { anunciar: vi.fn() } },
        { provide: TiposDeFaseApi, useValue: { listar: () => pagina([]) } },
        { provide: PrecedenciasFaseApi, useValue: { listar: () => pagina([]) } },
        { provide: TiposBancaApi, useValue: { listar: () => pagina([]) } },
        { provide: CategoriasDocumentoApi, useValue: { listar: () => pagina([]) } },
        { provide: TiposEtapaApi, useValue: { listar: () => pagina([]) } },
        { provide: TiposDocumentoApi, useValue: { listar: () => pagina([]) } },
        { provide: TiposAtoApi, useValue: { listar: () => pagina([]) } },
        { provide: RegrasCatalogoApi, useValue: { listar: () => pagina([]) } },
        { provide: MotivosDeDecisaoApi, useValue: { listar: () => pagina([]) } },
        { provide: UnidadesApi, useValue: { listar: () => pagina([]) } },
        { provide: TiposDeDecisaoApi, useValue: { listar: () => RESPOSTA_DO_VOCABULARIO } },
        {
          provide: VocabulariosDaComprovacaoApi,
          useValue: { listarConsequenciasDeIndeferimento: () => pagina([]) },
        },
        {
          provide: OpcoesDoRecursoApi,
          useValue: {
            listarUnidadesDePrazo: () => pagina([]),
            listarEfeitosSuspensivos: () => pagina([]),
            listarQuemPodeRecorrer: () => pagina([]),
            listarGuardasDaVaga: () => pagina([]),
          },
        },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
    desempate = TestBed.inject(DadosDoDesempate);
    situacao = TestBed.inject(SituacaoDosCatalogosDoCronograma);
    appRef = TestBed.inject(ApplicationRef);
    titulo = document.createElement('h1');
    titulo.tabIndex = -1;
    const passo = document.createElement('div');
    passo.className = 'step-head';
    passo.append(titulo);
    subtitulo = document.createElement('h2');
    subtitulo.id = 'sel-cronograma-subtitulo';
    subtitulo.tabIndex = -1;
    botao = document.createElement('button');
    document.body.append(passo, subtitulo, botao);
  });

  afterEach(() => {
    document.body.replaceChildren();
    try {
      controller.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  async function falharDados(): Promise<void> {
    situacao.carregar();
    const pedido = controller.expectOne((r) => r.url === ROTA_DADOS);
    pedido.flush(PROBLEMA, ERRO_DO_SERVIDOR);
    await atualizar();
  }

  function removerNaRenderizacao(): void {
    afterNextRender({ earlyRead: () => botao.remove() }, { injector: appRef.injector });
  }

  it('o foco vai ao destino do Desempate e não ao do cronograma quando o Desempate pede de novo', async () => {
    await falharDados();
    botao.focus();
    desempate.leitura.tentar();
    appRef.tick();
    removerNaRenderizacao();
    const pedido = controller.expectOne((r) => r.url === ROTA_DADOS);
    pedido.flush(DADOS);
    await atualizar();

    expect(document.activeElement).toBe(titulo);
    expect(document.activeElement).not.toBe(subtitulo);
  });

  it('o foco vai ao destino do cronograma e não ao do Desempate quando o cronograma pede de novo', async () => {
    await falharDados();
    botao.focus();
    situacao.leitura.tentar();
    appRef.tick();
    removerNaRenderizacao();
    const pedido = controller.expectOne((r) => r.url === ROTA_DADOS);
    pedido.flush(DADOS);
    await atualizar();

    expect(document.activeElement).toBe(subtitulo);
    expect(document.activeElement).not.toBe(titulo);
  });
});
