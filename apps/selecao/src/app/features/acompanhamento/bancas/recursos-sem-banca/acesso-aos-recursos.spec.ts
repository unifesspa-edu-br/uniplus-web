import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appRoutes } from '../../../../app.routes';

const telaVazia = vi.hoisted(() => async () => {
  const { Component } = await import('@angular/core');
  return Component({ template: '', standalone: true })(class {});
});

vi.mock('../../../../layout/layout', async () => ({ LayoutComponent: await telaVazia() }));

describe('acesso direto aos recursos que aguardam banca', () => {
  const url = '/acompanhamento/processos/p/recursos-sem-banca';
  const concedidas = signal<readonly string[]>([]);
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        {
          provide: AuthService,
          useValue: { authenticated: () => true, sessaoEncerrada: () => false },
        },
        {
          provide: PermissoesService,
          useValue: {
            garantir: () => Promise.resolve(),
            temAlguma: (...codigos: string[]) =>
              codigos.some((codigo) => concedidas().includes(codigo)),
          },
        },
      ],
    });
    router = TestBed.inject(Router);
  });

  it.each([
    [[], '/acesso-negado'],
    [['selecao:bancas:consultar'], '/acesso-negado'],
    [['selecao:bancas:indicar'], '/acesso-negado'],
    [['selecao:bancas:indicar', 'selecao:bancas:consultar'], url],
  ])('decide o endereço com as permissões %s', async (permissoes, destino) => {
    concedidas.set(permissoes);
    await router.navigateByUrl(url);
    expect(router.url).toBe(destino);
  });
});
