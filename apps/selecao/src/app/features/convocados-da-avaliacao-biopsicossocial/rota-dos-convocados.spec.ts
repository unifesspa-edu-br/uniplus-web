import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { describe, expect, it, vi } from 'vitest';

import { appRoutes } from '../../app.routes';
import { rotaDosConvocados } from './rota-dos-convocados';

const telaVazia = vi.hoisted(() => async () => {
  const { Component } = await import('@angular/core');
  return Component({ template: '', standalone: true })(class {});
});

vi.mock('../../layout/layout', async () => ({ LayoutComponent: await telaVazia() }));
vi.mock('./convocados-da-avaliacao-biopsicossocial.page', async () => ({
  ConvocadosDaAvaliacaoBiopsicossocialPage: await telaVazia(),
}));

/** Navega pela árvore real de rotas, sem instanciar a tela. */
async function irComAsPermissoes(concedidas: readonly string[]): Promise<string> {
  const temAlguma = (...codigos: string[]) => codigos.some((c) => concedidas.includes(c));
  const sessao = { authenticated: signal(true), sessaoEncerrada: () => false, sessao: () => 'p:1' };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(appRoutes),
      { provide: AuthService, useValue: sessao },
      {
        provide: PermissoesService,
        useValue: { garantir: () => Promise.resolve(), temAlguma },
      },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(rotaDosConvocados('abc').join('/'));
  return router.url;
}

describe('rota dos convocados para a avaliação biopsicossocial', () => {
  it('abre a quem tem a permissão da lista, sem poder configurar o processo', async () => {
    const url = await irComAsPermissoes([
      'selecao:convocados-da-avaliacao-biopsicossocial:consultar',
    ]);

    expect(url).toBe('/processo-seletivo/abc/convocados-da-avaliacao-biopsicossocial');
  });

  it('leva ao acesso negado quem só avalia nas bancas ou configura processos', async () => {
    const url = await irComAsPermissoes([
      'selecao:avaliacoes:avaliar',
      'selecao:processos:configurar',
    ]);

    expect(url).toBe('/acesso-negado');
  });
});
