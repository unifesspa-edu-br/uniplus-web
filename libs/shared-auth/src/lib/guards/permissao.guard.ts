import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { CodigoDePermissao, ModuloDePermissao } from '@uniplus/shared-auth/bootstrap';
import { esperaPorSessaoEncerrada } from './aguardar-decisao-sessao';

/**
 * Guarda de rota pelas permissões efetivas. Sem sessão, dispara o login (401); com sessão e sem a
 * permissão, ou com a consulta indisponível, leva a `/acesso-negado` (403). A decisão real
 * continua sendo da API a cada requisição.
 *
 * @param codigos permissões aceitas (OR lógico).
 */
export function permissaoGuard(...codigos: readonly CodigoDePermissao[]): CanActivateFn {
  return decidir((permissoes) => permissoes.temAlguma(...codigos));
}

/** Como {@link permissaoGuard}, aceitando qualquer permissão dos módulos informados. */
export function permissaoNoModuloGuard(...modulos: readonly ModuloDePermissao[]): CanActivateFn {
  return decidir((permissoes) => permissoes.temNoModulo(...modulos));
}

export async function aguardarPermissoesComSessao(
  permissoes: PermissoesService,
  auth: AuthService,
): Promise<void> {
  const esperar = esperaPorSessaoEncerrada(auth);
  await permissoes.garantir();
  await esperar();
}

function decidir(permitido: (permissoes: PermissoesService) => boolean): CanActivateFn {
  return async (_route, state) => {
    const auth = inject(AuthService);
    const permissoes = inject(PermissoesService);
    const router = inject(Router);

    if (!auth.authenticated()) {
      return iniciarLogin(auth, state.url);
    }

    await aguardarPermissoesComSessao(permissoes, auth);
    return permitido(permissoes) ? true : router.createUrlTree(['/acesso-negado']);
  };
}

async function iniciarLogin(auth: AuthService, url: string): Promise<false> {
  const esperar = esperaPorSessaoEncerrada(auth);
  await esperar();
  void auth.login(url);
  return false;
}
