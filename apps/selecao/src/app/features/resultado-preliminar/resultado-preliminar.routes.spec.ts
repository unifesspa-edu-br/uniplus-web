import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it } from 'vitest';

import { appRoutes } from '../../app.routes';

const URL_DA_LISTA = '/processo-seletivo/abc/resultados-preliminares';

const permissoes = signal<readonly string[]>([]);
const permissoesStub = {
  garantir: () => Promise.resolve(),
  tem: (codigo: string) => permissoes().includes(codigo),
  temNoModulo: () => false,
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => permissoes().includes(codigo)),
};

/** Navega pela árvore real de rotas, sem outlet: os guards rodam e nenhuma tela é instanciada. */
describe('rotas do resultado preliminar', () => {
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

  async function abrirALista(concedidas: readonly string[]): Promise<string> {
    permissoes.set(concedidas);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(URL_DA_LISTA);
    return router.url;
  }

  it('abre a lista a quem publica os documentos de uma fase', async () => {
    expect(await abrirALista(['selecao:documentos-da-fase:publicar'])).toBe(URL_DA_LISTA);
  });

  it('nega a lista a quem só configura processos', async () => {
    expect(await abrirALista(['selecao:processos:configurar'])).toBe('/acesso-negado');
  });
});
