import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { appRoutes } from './app.routes';

const telaVazia = vi.hoisted(() => async (selector: string) => {
  const { Component } = await import('@angular/core');
  return Component({ selector, template: '', standalone: true })(class {});
});
vi.mock('./layout/layout', async () => ({ LayoutComponent: await telaVazia('sel-layout-teste') }));
vi.mock('./features/minhas-designacoes/minhas-designacoes.page', async () => ({
  MinhasDesignacoesPage: await telaVazia('sel-designacoes-teste'),
}));

it('abre minhas designações somente com sessão', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(appRoutes),
      {
        provide: AuthService,
        useValue: { authenticated: signal(true), sessaoEncerrada: () => false },
      },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl('/minhas-designacoes');
  expect(router.url).toBe('/minhas-designacoes');
  expect(router.routerState.snapshot.root.firstChild?.firstChild?.title).toBe('Minhas designações');
});

it('não abre minhas designações sem sessão', async () => {
  const login = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(appRoutes),
      {
        provide: AuthService,
        useValue: { authenticated: signal(false), sessaoEncerrada: () => false, login },
      },
    ],
  });
  const router = TestBed.inject(Router);
  expect(await router.navigateByUrl('/minhas-designacoes')).toBe(false);
  expect(router.url).not.toBe('/minhas-designacoes');
  expect(login).toHaveBeenCalledWith('/minhas-designacoes');
});
