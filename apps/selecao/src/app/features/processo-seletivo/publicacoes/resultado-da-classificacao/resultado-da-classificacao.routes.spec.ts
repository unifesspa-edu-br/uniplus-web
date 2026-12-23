import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it } from 'vitest';

import { appRoutes } from '../../../../app.routes';

const ENDERECO = '/processo-seletivo/abc/publicacoes/def/resultado';
const permissoes = signal<readonly string[]>([]);
const permissoesStub = {
  garantir: () => Promise.resolve(),
  tem: (codigo: string) => permissoes().includes(codigo),
  temNoModulo: () => false,
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => permissoes().includes(codigo)),
};

/** Navega pela árvore real de rotas, sem outlet: os guards rodam e nenhuma tela é instanciada. */
describe('rota do resultado da classificação', () => {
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

  it.each([
    [['selecao:documentos-da-fase:publicar'], ENDERECO],
    [['selecao:processos:configurar'], '/acesso-negado'],
  ])('com as permissões %j, leva a %s', async (tem, destino) => {
    permissoes.set(tem);
    const router = TestBed.inject(Router);

    await router.navigateByUrl(ENDERECO);

    expect(router.url).toBe(destino);
  });
});
