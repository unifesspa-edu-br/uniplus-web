import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk } from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { SEM_CAPACIDADES } from './acesso/capacidades-na-banca';
import { appRoutes } from './app.routes';

vi.mock('./layout/layout', async () => {
  const { Component } = await import('@angular/core');
  return {
    LayoutComponent: Component({ selector: 'teste-layout', template: '', standalone: true })(
      class {},
    ),
  };
});
vi.mock('./features/julgamento-do-recurso/recursos.page', async () => {
  const { Component } = await import('@angular/core');
  return {
    RecursosPage: Component({ selector: 'teste-recursos', template: '', standalone: true })(
      class {},
    ),
  };
});
vi.mock('./features/julgamento-do-recurso/julgamento.page', async () => {
  const { Component } = await import('@angular/core');
  return {
    JulgamentoPage: Component({ selector: 'teste-julgamento', template: '', standalone: true })(
      class {},
    ),
  };
});

describe('rota dos recursos', () => {
  const url = '/processo-seletivo/abc/fases/fase/bancas/banca/recursos';
  const permissoes = signal<readonly string[]>([]);
  const obter = vi.fn();
  let router: Router;
  beforeEach(() => {
    permissoes.set([]);
    obter.mockReset().mockReturnValue(of(apiOk(SEM_CAPACIDADES, 200, new HttpHeaders())));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        {
          provide: AuthService,
          useValue: {
            authenticated: () => true,
            sessaoEncerrada: () => false,
            sessao: () => 'pessoa:1',
          },
        },
        {
          provide: PermissoesService,
          useValue: {
            garantir: () => Promise.resolve(),
            temAlguma: (...codigos: string[]) => codigos.some((c) => permissoes().includes(c)),
          },
        },
        { provide: CapacidadesNaBancaApi, useValue: { obter } },
      ],
    });
    router = TestBed.inject(Router);
  });
  it('abre com permissão e designação na banca', async () => {
    permissoes.set(['selecao:recursos:julgar']);
    const banca = {
      faseId: 'fase',
      bancaId: 'banca',
      nome: 'Banca',
      podePresidir: false,
      decididoPorUmaPessoa: false,
    };
    obter.mockReturnValue(
      of(apiOk({ ...SEM_CAPACIDADES, bancasDeRecurso: [banca] }, 200, new HttpHeaders())),
    );
    await router.navigateByUrl(url);
    expect(router.url).toBe(url);
  });
  it('nega sem a permissão, mesmo com designação na banca', async () => {
    const banca = {
      faseId: 'fase',
      bancaId: 'banca',
      nome: 'Banca',
      podePresidir: false,
      decididoPorUmaPessoa: false,
    };
    obter.mockReturnValue(
      of(apiOk({ ...SEM_CAPACIDADES, bancasDeRecurso: [banca] }, 200, new HttpHeaders())),
    );
    await router.navigateByUrl(url);
    expect(router.url).toBe('/acesso-negado');
  });
  it('nega sem designação na banca', async () => {
    permissoes.set(['selecao:recursos:julgar']);
    await router.navigateByUrl(url);
    expect(router.url).toBe('/acesso-negado');
  });
  it('abre o julgamento com permissão e designação', async () => {
    permissoes.set(['selecao:recursos:julgar']);
    const banca = {
      faseId: 'fase',
      bancaId: 'banca',
      nome: 'Banca',
      podePresidir: false,
      decididoPorUmaPessoa: false,
    };
    obter.mockReturnValue(
      of(apiOk({ ...SEM_CAPACIDADES, bancasDeRecurso: [banca] }, 200, new HttpHeaders())),
    );
    await router.navigateByUrl(`${url}/julgamento`);
    expect(router.url).toBe(`${url}/julgamento`);
  });
  it('nega o julgamento sem permissão ou designação', async () => {
    await router.navigateByUrl(`${url}/julgamento`);
    expect(router.url).toBe('/acesso-negado');
    permissoes.set(['selecao:recursos:julgar']);
    await router.navigateByUrl(`${url}/julgamento`);
    expect(router.url).toBe('/acesso-negado');
  });
});
