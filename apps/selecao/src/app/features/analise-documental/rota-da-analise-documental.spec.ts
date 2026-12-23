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
vi.mock('./analise-documental.page', async () => ({ AnaliseDocumentalPage: await telaVazia() }));
vi.mock('./cadastro/cadastro-da-banca.page', async () => ({
  CadastroDaBancaPage: await telaVazia(),
}));

const URL = '/processo-seletivo/abc/fases/f/etapas/e/bancas/b/analise-documental';
const BANCA = { faseId: 'f', etapaId: 'e', bancaId: 'b', nome: 'Banca', podeConduzir: false };

vi.mock('./pre-analise/cadastro-da-pre-analise.page', async () => ({
  CadastroDaPreAnalisePage: await telaVazia(),
}));

const URL_DA_PRE_ANALISE = URL.replace('analise-documental', 'pre-analise');
const PRE_ANALISE = { ...BANCA, papel: 'CONFERE_E_PEDE_REENVIO' as const };

describe('rotas da banca de avaliação', () => {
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
    ['abre para quem avalia em banca do processo, sem permissão de configurar', [BANCA], URL],
    ['nega a quem não avalia em banca do processo', [], '/acesso-negado'],
  ])('%s', async (_regra, bancasDeAvaliacao, destino) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(URL);

    expect(router.url).toBe(destino);
  });

  it.each([
    ['o cadastro aberto exige a mesma capacidade da lista', [], '/acesso-negado'],
    ['o cadastro aberto abre para quem avalia em banca do processo', [BANCA], `${URL}/a1`],
  ])('%s', async (_regra, bancasDeAvaliacao, destino) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(`${URL}/a1`);

    expect(router.url).toBe(destino);
  });

  it.each([
    ['a lista da pré-análise abre para essa banca', PRE_ANALISE, URL_DA_PRE_ANALISE, true],
    ['o cadastro em pré-análise também', PRE_ANALISE, `${URL_DA_PRE_ANALISE}/a1`, true],
    ['a banca de análise não entra na pré-análise', BANCA, URL_DA_PRE_ANALISE, false],
    ['a banca de pré-análise não entra na análise documental', PRE_ANALISE, URL, false],
  ])('%s', async (_regra, banca, endereco, permitido) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [banca] });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(endereco);

    expect(router.url).toBe(permitido ? endereco : '/acesso-negado');
  });
});
