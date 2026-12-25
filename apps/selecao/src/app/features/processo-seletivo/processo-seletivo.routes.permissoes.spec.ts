import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it } from 'vitest';

import { appRoutes } from '../../app.routes';
// O que as rotas permitidas carregam sob demanda entra já na coleta: sem isso, o primeiro caso paga a
// compilação desse código dentro do próprio prazo e estoura em máquina ocupada ou sem cache.
import './processo-seletivo.routes';
import './publicacoes/publicacoes-do-processo.page';

const permissoes = signal<readonly string[]>([]);
const permissoesStub = {
  garantir: () => Promise.resolve(),
  tem: (codigo: string) => permissoes().includes(codigo),
  temNoModulo: () => false,
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => permissoes().includes(codigo)),
};

/** Navega pela árvore real de rotas, sem outlet: os guards rodam e nenhuma tela é instanciada. */
describe('rotas do processo para quem só publica documentos de uma fase', () => {
  beforeEach(() => {
    permissoes.set(['selecao:documentos-da-fase:publicar']);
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

  async function ir(url: string): Promise<string> {
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    return router.url;
  }

  it.each(['/processo-seletivo', '/processo-seletivo/abc/publicacoes'])('abre %s', async (url) => {
    expect(await ir(url)).toBe(url);
  });

  it.each([
    '/processo-seletivo/novo',
    '/processo-seletivo/abc',
    '/processo-seletivo/abc/retificacao',
    '/processo-seletivo/abc/simulacao/inscricao',
    '/processo-seletivo/rascunhos/x',
  ])('nega %s', async (url) => {
    expect(await ir(url)).toBe('/acesso-negado');
  });

  it('nega as publicações a quem só consulta inscrições', async () => {
    permissoes.set(['selecao:inscricoes:consultar']);

    expect(await ir('/processo-seletivo/abc/publicacoes')).toBe('/acesso-negado');
  });
});
