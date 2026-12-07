import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { aguardarPermissoesComSessao } from '@uniplus/shared-auth/guards';

/** Só espera as permissões da sessão chegarem; a decisão de acesso é de quem a declara. */
export const aguardarPermissoes: CanActivateFn = async () => {
  await aguardarPermissoesComSessao(inject(PermissoesService), inject(AuthService));
  return true;
};
