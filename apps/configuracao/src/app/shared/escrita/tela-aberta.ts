import { DestroyRef, inject } from '@angular/core';

/**
 * Diz se a tela que criou o serviço continua aberta. Depois que o componente é destruído, a
 * resposta que chega tarde não avisa, não muda sinais nem navega.
 */
export function telaAberta(): () => boolean {
  let aberta = true;
  inject(DestroyRef).onDestroy(() => {
    aberta = false;
  });
  return () => aberta;
}
