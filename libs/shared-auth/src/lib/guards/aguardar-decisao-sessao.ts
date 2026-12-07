import { inject, Injector } from '@angular/core';
import { AuthService, SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';

/** Chamar ainda no contexto de injeção da guarda; o retorno pode ser usado depois de um `await`. */
export function esperaPorSessaoEncerrada(auth: AuthService): () => Promise<void> | undefined {
  const injector = inject(Injector);
  return () => {
    if (!auth.sessaoEncerrada()) return undefined;
    injector.get(SessaoEncerrada).reabrir();
    // Preserva a navegação até a pessoa decidir entrar ou navegar para outro lugar.
    return new Promise<void>(() => undefined);
  };
}
