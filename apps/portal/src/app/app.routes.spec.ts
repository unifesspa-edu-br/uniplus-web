import { describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, type CanActivateFn } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  AuthService,
  PerfisDeAcessoService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { appRoutes } from './app.routes';

describe('appRoutes do Portal', () => {
  it('leva uma URL desconhecida para /processos', () => {
    const curinga = appRoutes.find((rota) => rota.path === '**');
    expect(curinga?.redirectTo).toBe('processos');
  });

  it('oferece acessibilidade sem guarda no shell público, carregada sob demanda', async () => {
    const shell = appRoutes.find((rota) =>
      rota.children?.some((filha) => filha.path === 'processos'),
    );
    const pagina = shell?.children?.find((rota) => rota.path === 'acessibilidade');
    expect(shell?.canActivate).toBeUndefined();
    expect(pagina?.canActivate).toBeUndefined();
    expect(pagina?.title).toBe('Acessibilidade');
    expect(await shell?.loadComponent?.()).toBe(
      (await import('./layout/portal-shell')).PortalShellComponent,
    );
    expect(await pagina?.loadComponent?.()).toBe(
      (await import('./features/acessibilidade/declaracao-de-acessibilidade.page'))
        .DeclaracaoDeAcessibilidadePage,
    );
  });

  it('abre a página no shell público para quem não entrou', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        { provide: AuthService, useValue: { login: () => undefined, logout: () => undefined } },
        {
          provide: UserContextService,
          useValue: {
            user: signal(null),
            displayName: signal(''),
            firstDisplayName: signal(''),
            isAuthenticated: signal(false),
          },
        },
        {
          provide: PerfisDeAcessoService,
          useValue: { estado: signal('carregada'), rotulos: signal([]), perfis: signal([]) },
        },
      ],
    });
    const navegador = await RouterTestingHarness.create();
    await navegador.navigateByUrl('/acessibilidade');
    expect(navegador.routeNativeElement?.querySelector('main h1')?.textContent).toBe(
      'Acessibilidade',
    );
    expect(navegador.routeNativeElement?.querySelector('footer')).toBeTruthy();
  });

  it('oferece modelos de documentos sem guarda no shell público', () => {
    const shell = appRoutes.find((rota) =>
      rota.children?.some((filha) => filha.path === 'processos'),
    );
    const pagina = shell?.children?.find((rota) => rota.path === 'modelos-de-documentos');
    expect(shell?.canActivate).toBeUndefined();
    expect(pagina?.canActivate).toBeUndefined();
    expect(pagina?.title).toBe('Modelos de documentos');
    expect(pagina?.loadComponent).toBeDefined();
  });

  it('sem sessão, o convite de assinante volta do login a um endereço fixo', async () => {
    const login = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        {
          provide: AuthService,
          useValue: { login, authenticated: () => false, sessaoEncerrada: () => false },
        },
      ],
    });
    const shell = appRoutes.find((rota) =>
      rota.children?.some((filha) => filha.path === 'processos'),
    );
    const pagina = shell?.children?.find((rota) => rota.path === 'assinantes/aceite');
    const guarda = pagina?.canActivate?.[0] as CanActivateFn;

    const liberada = TestBed.runInInjectionContext(() =>
      guarda({} as never, { url: '/assinantes/aceite#referencia=segredo' } as never),
    );

    expect(liberada).toBe(false);
    expect(login).toHaveBeenCalledExactlyOnceWith('/assinantes/aceite');
  });

  const paginaDeAgendamentos = () =>
    appRoutes
      .find((rota) => rota.children?.some((filha) => filha.path === 'processos'))
      ?.children?.find((rota) => rota.path === 'meus-agendamentos');

  it('publica no shell público o endereço público da página', async () => {
    const pagina = paginaDeAgendamentos();

    expect(pagina?.title).toBe('Meus agendamentos');
    expect(await pagina?.loadComponent?.()).toBe(
      (await import('./features/agendamentos/meus-agendamentos.page')).MeusAgendamentosPage,
    );
  });

  it('sem sessão, leva ao login e volta a Meus agendamentos', () => {
    const login = vi.fn();
    const semSessao = { login, authenticated: () => false, sessaoEncerrada: () => false };
    TestBed.configureTestingModule({
      providers: [provideRouter(appRoutes), { provide: AuthService, useValue: semSessao }],
    });
    const guarda = paginaDeAgendamentos()?.canActivate?.[0] as CanActivateFn;

    const liberada = TestBed.runInInjectionContext(() =>
      guarda({} as never, { url: '/meus-agendamentos' } as never),
    );

    expect(liberada).toBe(false);
    expect(login).toHaveBeenCalledExactlyOnceWith('/meus-agendamentos');
  });

  it('não registra mais a rota /perfil — o perfil é o modal do menu do avatar', () => {
    const caminhos = appRoutes.flatMap((rota) => [
      rota.path,
      ...(rota.children?.map((filha) => filha.path) ?? []),
    ]);
    expect(caminhos).not.toContain('perfil');
  });
});
