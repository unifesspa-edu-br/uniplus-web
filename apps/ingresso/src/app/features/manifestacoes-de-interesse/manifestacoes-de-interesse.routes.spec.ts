import { TestBed } from '@angular/core/testing';
import {
  Router,
  provideRouter,
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  type Route,
  type RouterStateSnapshot,
  type UrlTree,
} from '@angular/router';
import { AuthService, PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '../../app.routes';

const { manifestacoesDeInteresseConsultar: CONSULTAR } = PERMISSAO.selecao;
const { manifestacoesDeInteresseDefinirPrazo: DEFINIR } = PERMISSAO.selecao;

function rotaDaArea(): Route | undefined {
  return appRoutes
    .flatMap((rota) => rota.children ?? [])
    .find((rota) => rota.path === 'manifestacoes-de-interesse');
}

/** Executa a guarda da área como o roteador faria, para quem tem as permissões dadas. */
async function acessoPeloEndereco(concedidas: readonly string[]): Promise<string> {
  const temAlguma = (...codigos: string[]) => codigos.some((c) => concedidas.includes(c));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: AuthService,
        useValue: { authenticated: () => true, sessaoEncerrada: () => false },
      },
      { provide: PermissoesService, useValue: { temAlguma, garantir: async () => undefined } },
    ],
  });
  const guarda = rotaDaArea()?.canActivate?.[0] as CanActivateFn;
  const destino = { url: '/manifestacoes-de-interesse' } as RouterStateSnapshot;
  const decisao = await TestBed.runInInjectionContext(() =>
    guarda({} as ActivatedRouteSnapshot, destino),
  );
  return decisao === true ? 'aberta' : TestBed.inject(Router).serializeUrl(decisao as UrlTree);
}

describe('rota da manifestação de interesse', () => {
  it.each([CONSULTAR, DEFINIR])('abre pelo endereço a quem tem %s', async (permissao) => {
    expect(await acessoPeloEndereco([permissao])).toBe('aberta');
  });

  it('mostra a recusa a quem não tem nenhuma das duas', async () => {
    expect(await acessoPeloEndereco([PERMISSAO.selecao.processosAcompanhar])).toBe(
      '/acesso-negado',
    );
  });
});
