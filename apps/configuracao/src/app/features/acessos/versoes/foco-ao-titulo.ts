import { Injector, Signal, afterNextRender, effect, inject, untracked } from '@angular/core';
import { focoEstaLivre } from '../../../shared/foco';

/**
 * Quando uma escrita termina, o botão que a acionou pode ter saído da tela. Se ninguém tomou o foco
 * (a sobreposição fechada o devolve ao acionador que ainda existe), ele vai ao título da página.
 *
 * Com `alvo`, a escrita começada em outro registro não move o foco quando termina.
 *
 * Chamar em contexto de injeção.
 */
export function devolverFocoAoTitulo(
  gravando: Signal<boolean>,
  idDoTitulo: string,
  alvo?: Signal<string>,
): void {
  const injector = inject(Injector);
  const terminou = acompanharOFimDaEscrita();
  effect(() => {
    if (!terminou(gravando(), alvo?.())) return;
    untracked(() => focarDepoisDaRenderizacao(injector, idDoTitulo));
  });
}

/** Diz quando termina uma escrita; a que estava em curso na troca de alvo deixa de contar. */
function acompanharOFimDaEscrita(): (gravando: boolean, alvo: string | undefined) => boolean {
  let estavaGravando = false;
  let alvoAnterior: string | undefined;
  return (gravando, alvo) => {
    const trocou = alvo !== alvoAnterior;
    alvoAnterior = alvo;
    const terminou = !trocou && estavaGravando && !gravando;
    estavaGravando = !trocou && gravando;
    return terminou;
  };
}

function focarDepoisDaRenderizacao(injector: Injector, idDoTitulo: string): void {
  afterNextRender(
    () => {
      if (focoEstaLivre()) document.getElementById(idDoTitulo)?.focus();
    },
    { injector },
  );
}
