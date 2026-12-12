import { effect, ElementRef, inject, Injectable, type Signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import type { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';
import { ANCORA_DE_ENVIO, destinoDaAncora, type DestinoDaAncora } from './destino-da-ancora';
import { PreenchimentoDosFormularios } from './preenchimento-dos-formularios';

@Injectable()
export class AberturaPorAncora {
  private readonly rota = inject(ActivatedRoute);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly preenchimento = inject(PreenchimentoDosFormularios);

  acompanhar(instancias: Signal<readonly FormularioDoCandidatoComponent[]>): void {
    const ancora = this.rota.snapshot.fragment;
    if (!ancora) return;
    let resolvida = false;
    effect(() => {
      if (resolvida || !this.preenchimento.pronto()) return;
      const formularios = instancias().map((instancia) => ({
        formulario: instancia.noProcesso()?.codigo ?? '',
        passos: instancia.navegacao.chaves(),
      }));
      resolvida = true;
      const destino = destinoDaAncora(ancora, formularios);
      if (destino) untracked(() => this.abrir(destino));
    });
  }

  private abrir(destino: DestinoDaAncora): void {
    this.preenchimento.irAoFormulario(destino.formulario, (formulario) => {
      const foco = destino.enviar
        ? () => this.raiz.nativeElement.querySelector<HTMLElement>(`#${ANCORA_DE_ENVIO}`)
        : undefined;
      formulario.navegacao.irAoPasso(destino.passo, foco, destino.enviar);
    });
  }
}
