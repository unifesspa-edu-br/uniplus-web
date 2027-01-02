import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it } from 'vitest';

import { appRoutes } from '../../app.routes';

const URL_DAS_PENDENCIAS = '/processo-seletivo/abc/classificacao/p-1/pendencias';

const permissoes = signal<readonly string[]>([]);
const permissoesStub = {
  garantir: () => Promise.resolve(),
  tem: (codigo: string) => permissoes().includes(codigo),
  temNoModulo: () => false,
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => permissoes().includes(codigo)),
};

/** Navega pela árvore real de rotas, sem outlet: os guards rodam e nenhuma tela é instanciada. */
describe('rotas da classificação do processo', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        {
          provide: AuthService,
          useValue: { authenticated: signal(true), sessaoEncerrada: () => false },
        },
        { provide: PermissoesService, useValue: permissoesStub },
      ],
    });
  });

  async function abrirAsPendencias(concedidas: readonly string[]): Promise<string> {
    permissoes.set(concedidas);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(URL_DAS_PENDENCIAS);
    return router.url;
  }

  it('abre as pendências a quem consulta a classificação', async () => {
    expect(await abrirAsPendencias(['selecao:classificacao:consultar'])).toBe(URL_DAS_PENDENCIAS);
  });

  it('nega as pendências a quem só configura processos', async () => {
    expect(await abrirAsPendencias(['selecao:processos:configurar'])).toBe('/acesso-negado');
  });

  it('nega a página do cálculo, com as decisões por aplicar, a quem não consulta', async () => {
    permissoes.set(['selecao:classificacao:calcular']);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/processo-seletivo/abc/classificacao/p-1');

    expect(router.url).toBe('/acesso-negado');
  });
});
