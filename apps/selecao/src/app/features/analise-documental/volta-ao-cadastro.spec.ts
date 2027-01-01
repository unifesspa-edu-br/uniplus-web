import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  RouteReuseStrategy,
  Router,
  provideRouter,
  withComponentInputBinding,
  type Routes,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ModoDeDeliberacao,
  SELECAO_BASE_PATH,
  SituacaoDaVotacaoCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../acesso/capacidades-na-banca.testing';
import { appRoutes } from '../../app.routes';
import { EditorRouteReuseStrategy } from '../../editor-route-reuse.strategy';
import { BANCA, URL_DA_BANCA, cadastro, resumo } from './analise-documental.testing';
import { URL_DO_CADASTRO } from './cadastro/cadastro.testing';
import { DADOS_DA_PESSOA, cadastroDaPessoa } from './cadastro/dados-da-pessoa.testing';
import { dadosGuardados } from './cadastro/dados-guardados.testing';
import { VOTACAO_ABERTA } from './votacao/votacao.testing';

const ENDERECO_DA_BANCA = '/processo-seletivo/p/fases/f/etapas/e/bancas/b';
const DA_BANCA = /\/(analise-documental|votacao)(\/:avaliacaoId)?$/;

/** As rotas do aplicativo, sem os guardas de entrada: o que se prova aqui são as consultas. */
function rotasDaBanca(): Routes {
  return appRoutes
    .flatMap((rota) => rota.children ?? [])
    .filter((rota) => DA_BANCA.test(rota.path ?? ''))
    .map((rota) => ({ ...rota, canActivate: [] }));
}

const NA_LISTA = cadastro({
  situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
  atribuidaAMim: true,
  votacao: {
    situacao: { codigo: SituacaoDaVotacaoCodigo.ABERTA, rotulo: 'Aberta' },
    faltam: 1,
    euVotei: false,
  },
});

const TELAS = [
  {
    tela: 'na análise documental',
    segmento: 'analise-documental',
    modoDeDeliberacao: ModoDeDeliberacao.ATO_INDIVIDUAL,
    votacao: false,
  },
  {
    tela: 'na votação',
    segmento: 'votacao',
    modoDeDeliberacao: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO,
    votacao: true,
  },
];

describe.each(TELAS)('voltar ao cadastro depois de o acesso terminar, $tela', (caso) => {
  const lista = `${ENDERECO_DA_BANCA}/${caso.segmento}`;
  const endereco = `${lista}/a1`;
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  afterEach(() => {
    try {
      http.verify({ ignoreCancelled: true });
    } finally {
      harness.fixture.destroy();
      document.body.replaceChildren();
    }
  });

  const elemento = () => harness.fixture.nativeElement as HTMLElement;
  const guardados = () => dadosGuardados(harness.fixture.componentRef, DADOS_DA_PESSOA);

  async function assentar(): Promise<void> {
    for (let volta = 0; volta < 3; volta += 1) {
      await esperarUmTurno();
      TestBed.tick();
      harness.detectChanges();
    }
  }

  async function montar(): Promise<void> {
    const banca = { ...BANCA, modoDeDeliberacao: caso.modoDeDeliberacao };
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [banca] });
    TestBed.configureTestingModule({
      providers: [
        provideRouter(rotasDaBanca(), withComponentInputBinding()),
        provideLocationMocks(),
        { provide: RouteReuseStrategy, useClass: EditorRouteReuseStrategy },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        CAPACIDADES_DO_TESTE,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    document.body.appendChild(elemento());
  }

  async function responderALista(): Promise<void> {
    await assentar();
    http.expectOne((req) => req.url === `${URL_DA_BANCA}/avaliacoes`).flush([NA_LISTA]);
    http.expectOne(`${URL_DA_BANCA}/resumo-das-avaliacoes`).flush(resumo());
    await assentar();
  }

  async function irParaALista(): Promise<void> {
    await harness.navigateByUrl(lista);
    await responderALista();
  }

  /** Espera a navegação terminar: a tela de destino pode ainda estar sendo carregada. */
  async function chegarEm(destino: string): Promise<void> {
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(destino));
    await assentar();
  }

  async function seguir(seletor: string, destino: string): Promise<void> {
    const link = elemento().querySelector<HTMLAnchorElement>(seletor);
    if (!link) throw new Error(`Sem o link ${seletor}`);
    link.click();
    await chegarEm(destino);
  }

  /** As consultas novas do cadastro, ainda sem resposta. */
  function consultas() {
    const votacao = caso.votacao ? http.expectOne(`${URL_DO_CADASTRO}/votacao`) : null;
    return { votacao, cadastro: http.expectOne(URL_DO_CADASTRO) };
  }

  async function abrirPelaListaEPerderOAcesso(): Promise<void> {
    await montar();
    await irParaALista();
    await seguir(`a[href="${endereco}"]`, endereco);
    const { votacao, cadastro: doCadastro } = consultas();
    votacao?.flush(VOTACAO_ABERTA);
    doCadastro.flush(cadastroDaPessoa(), { headers: { ETag: '"1"' } });
    await assentar();
    expect(guardados()).toEqual(DADOS_DA_PESSOA);
    await perderOAcesso();
  }

  async function perderOAcesso(): Promise<void> {
    elemento().querySelector<HTMLButtonElement>('sel-cpf-pela-banca button')?.click();
    await assentar();
    http
      .expectOne(`${URL_DO_CADASTRO}/cpf/revelacao`)
      .flush({}, { status: 403, statusText: 'Recusa' });
    await assentar();
    http.expectOne(URL_DO_CADASTRO).flush({}, { status: 403, statusText: 'Recusa' });
    await assentar();
    expect(elemento().querySelectorAll('sel-cadastro-retirado')).toHaveLength(1);
  }

  const VOLTAS = [
    {
      caminho: 'pela lista',
      voltar: async () => {
        await seguir('a.btn--tertiary', lista);
        await responderALista();
        await seguir(`a[href="${endereco}"]`, endereco);
      },
    },
    {
      caminho: 'pelo endereço',
      voltar: async () => {
        await irParaALista();
        await harness.navigateByUrl(endereco);
        await assentar();
      },
    },
    {
      caminho: 'pelo botão do navegador',
      voltar: async () => {
        await irParaALista();
        TestBed.inject(Location).back();
        await chegarEm(endereco);
      },
    },
  ];

  it.each(VOLTAS)('$caminho, consulta a API de novo e começa sem dados', async ({ voltar }) => {
    await abrirPelaListaEPerderOAcesso();

    await voltar();

    const novas = consultas();
    expect(
      elemento().querySelectorAll('sel-cadastro-retirado, article, sel-decisao-registrada'),
    ).toHaveLength(0);
    expect(guardados()).toEqual([]);
    expect(novas.cadastro.cancelled).toBe(false);
  });
});
