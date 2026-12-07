import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { rotaPedida } from './rota-pedida';

describe('rotaPedida', () => {
  afterEach(() => TestBed.inject(Router).dispose());

  it('usa a URL extraída enquanto o carregamento preguiçoso está pendente', async () => {
    let iniciou!: () => void;
    const carregando = new Promise<void>((resolve) => (iniciou = resolve));
    const routes: Routes = [
      {
        path: 'inscricao',
        loadChildren: () => {
          iniciou();
          return new Promise<Routes>(() => undefined);
        },
      },
    ];
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const router = TestBed.inject(Router);
    void router.navigateByUrl('/inscricao/novo?passo=2');
    await carregando;
    expect(router.currentNavigation()?.finalUrl).toBeUndefined();
    expect(rotaPedida(router)).toBe('/inscricao/novo?passo=2');
  });

  it('usa a URL final enquanto uma guarda está pendente', async () => {
    let iniciou!: () => void;
    const aguardando = new Promise<void>((resolve) => (iniciou = resolve));
    const routes: Routes = [
      {
        path: 'pedida',
        canActivate: [
          () => {
            iniciou();
            return new Promise<boolean>(() => undefined);
          },
        ],
        children: [],
      },
    ];
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const router = TestBed.inject(Router);
    void router.navigateByUrl('/pedida?passo=2');
    await aguardando;
    expect(router.currentNavigation()?.finalUrl).toBeDefined();
    expect(rotaPedida(router)).toBe('/pedida?passo=2');
  });

  it('usa a URL atual sem navegação em andamento', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(rotaPedida(TestBed.inject(Router))).toBe('/');
  });
});
