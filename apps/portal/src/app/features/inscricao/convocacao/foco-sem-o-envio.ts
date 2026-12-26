import { ElementRef, Injector, type Signal, afterNextRender, effect, inject } from '@angular/core';
import type { PageHeaderComponent } from '@uniplus/shared-ui/components';

import type { AvisoDeVinculoComponent } from './aviso-de-vinculo.component';
import { VerificacaoDeVinculo } from './verificacao-de-vinculo';

/**
 * Sem o envio, os botões saem da tela e o de anexar documento é desativado: o foco pode estar neles. O do
 * botão de verificar o vínculo já vai ao aviso, e fica lá. Chamar ao construir a página.
 */
export function guardarOFocoSemOEnvio(
  aceitaEnvio: Signal<boolean | undefined>,
  cabecalho: Signal<PageHeaderComponent>,
  avisoDeVinculo: Signal<AvisoDeVinculoComponent | undefined>,
): void {
  const vinculo = inject(VerificacaoDeVinculo);
  const focarOMotivoDeNaoEnviar = (): void => {
    if (vinculo.recusa() === null) cabecalho().focar();
    else avisoDeVinculo()?.focar();
  };
  aoPerderOFoco(aceitaEnvio, focarOMotivoDeNaoEnviar);
}

function aoPerderOFoco(aceitaEnvio: Signal<boolean | undefined>, devolver: () => void): void {
  const pagina = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const injector = inject(Injector);
  const focado = (): Element | null => pagina.querySelector(':focus');
  effect(() => {
    if (aceitaEnvio() !== false) return;
    const haviaFoco = focado() !== null;
    const conferir = (): void => {
      if (haviaFoco && !podeTerOFoco(focado())) devolver();
    };
    afterNextRender(conferir, { injector });
  });
}

function podeTerOFoco(elemento: Element | null): boolean {
  return elemento !== null && !elemento.matches(':disabled');
}
