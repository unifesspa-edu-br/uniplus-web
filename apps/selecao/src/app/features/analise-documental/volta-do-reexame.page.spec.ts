import type { TestRequest } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider } from '@angular/core';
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
  SELECAO_BASE_PATH,
  SituacaoDoReexameCodigo,
  type ReexameNaListaDto,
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
import {
  BANCA,
  URL_DA_BANCA,
  cadastro,
  pedidoDaLista,
  pedidoDoResumo,
  pedidoDosReexames,
  resumo,
} from './analise-documental.testing';
import { URL_DO_REEXAME, reexameAberto } from './reexame/reexame.testing';

const LISTA = '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental';
const REEXAME = `${LISTA}/reexames/r1`;
const DA_BANCA = /\/analise-documental(\/reexames\/:recursoId)?$/;
const NA_LISTA: ReexameNaListaDto = {
  recursoId: 'r1',
  numeroInscricao: '2027000001',
  nome: 'Leandro Teste',
  chamada: { id: 'c1', numero: 1 },
  situacao: { codigo: SituacaoDoReexameCodigo.PENDENTE, rotulo: 'Pendente' },
  prazoEncerradoEm: '2027-02-03T14:35:00Z',
  documentos: 2,
  concluidoEm: null,
};

describe('AnaliseDocumentalPage — volta do reexame', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  afterEach(() => {
    try {
      http?.verify({ ignoreCancelled: true });
    } finally {
      harness?.fixture.destroy();
      document.body.replaceChildren();
      vi.useRealTimers();
    }
  });

  const elemento = () => harness.fixture.nativeElement as HTMLElement;

  async function assentar(): Promise<void> {
    for (let volta = 0; volta < 3; volta += 1) {
      await esperarUmTurno();
      TestBed.tick();
      harness.detectChanges();
    }
  }

  function rotas(): Routes {
    return appRoutes
      .flatMap((rota) => rota.children ?? [])
      .filter((rota) => DA_BANCA.test(rota.path ?? ''))
      .map((rota) => ({ ...rota, canActivate: [], canDeactivate: [] }));
  }

  function provedores(): (Provider | EnvironmentProviders)[] {
    return [
      provideRouter(rotas(), withComponentInputBinding()),
      provideLocationMocks(),
      { provide: RouteReuseStrategy, useClass: EditorRouteReuseStrategy },
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: '' },
      CAPACIDADES_DO_TESTE,
    ];
  }

  async function responderLista(): Promise<void> {
    pedidoDaLista(http).flush([cadastro()]);
    pedidoDoResumo(http).flush(resumo());
    pedidoDosReexames(http).flush([NA_LISTA], { headers: { 'X-Total-Count': '1' } });
    await assentar();
  }

  async function montar(): Promise<void> {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [BANCA] });
    TestBed.configureTestingModule({ providers: provedores() });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    document.body.appendChild(elemento());
    await harness.navigateByUrl(LISTA);
    await assentar();
    await responderLista();
  }

  async function irAoReexame(): Promise<void> {
    elemento().querySelector<HTMLAnchorElement>(`a[href="${REEXAME}"]`)?.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(REEXAME));
    await assentar();
    http.expectOne(URL_DO_REEXAME).flush(reexameAberto());
    await assentar();
    expect(elemento().querySelector('sel-reexame-do-recurso-page')).not.toBeNull();
  }

  async function voltarALista(): Promise<TestRequest> {
    elemento().querySelector<HTMLAnchorElement>('a.btn--tertiary')?.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(LISTA));
    await assentar();
    pedidoDaLista(http).flush([cadastro()]);
    pedidoDoResumo(http).flush(resumo());
    return pedidoDosReexames(http);
  }

  it('ao voltar do reexame, a lista dos reexames é lida de novo', async () => {
    await montar();
    await irAoReexame();

    const relido = await voltarALista();
    relido.flush([NA_LISTA], { headers: { 'X-Total-Count': '1' } });
    await assentar();

    expect(relido.request.url).toBe(`${URL_DA_BANCA}/reexames-de-recurso`);
    expect(elemento().textContent).toContain('Leandro Teste');
  });
});
