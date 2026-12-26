import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../acesso/capacidades-na-banca.testing';
import { appRoutes } from '../../app.routes';

const telaVazia = vi.hoisted(() => async () => {
  const { Component } = await import('@angular/core');
  return Component({ template: '', standalone: true })(class {});
});

vi.mock('../../layout/layout', async () => ({ LayoutComponent: await telaVazia() }));
vi.mock('./sessoes-da-banca.page', async () => ({ SessoesDaBancaPage: await telaVazia() }));

const URL = '/processo-seletivo/abc/fases/f/etapas/e/bancas/b/sessoes?chamada=c1';
const BANCA = {
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  nome: 'Banca',
  podeAgendar: false,
  podeAbrirLinks: false,
  encerrada: false,
};

describe('rota da agenda das sessões', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        CAPACIDADES_DO_TESTE,
        { provide: AuthService, useValue: { authenticated: () => true, sessao: () => 'pessoa:1' } },
        { provide: PermissoesService, useValue: { tem: () => false, temAlguma: () => false } },
      ],
    });
  });

  it.each([
    ['abre para quem tem banca com sessões, sem permissão de configurar', [BANCA], URL],
    ['nega a quem não tem banca com sessões', [], '/acesso-negado'],
  ])('%s', async (_regra, bancasComSessoes, destino) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasComSessoes });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(URL);

    expect(router.url).toBe(destino);
  });
});
