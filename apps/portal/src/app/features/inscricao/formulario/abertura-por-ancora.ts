import {
  afterNextRender,
  effect,
  ElementRef,
  inject,
  Injectable,
  Injector,
  signal,
  type Signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import type { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';
import {
  ANCORA_DE_ENVIO,
  destinoDaAncora,
  type DestinoDaAncora,
  type PassosDoFormularioNaAncora,
} from './destino-da-ancora';
import { PreenchimentoDosFormularios } from './preenchimento-dos-formularios';

/**
 * O que o link que abriu a página ainda faz com o foco: `a-resolver`, não se sabe se ele leva a
 * algum lugar; `atendendo`, o foco vai para o destino dele; `livre`, o link não disputa o foco.
 */
export type FocoDoLink = 'a-resolver' | 'atendendo' | 'livre';

@Injectable()
export class AberturaPorAncora {
  private readonly rota = inject(ActivatedRoute);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly preenchimento = inject(PreenchimentoDosFormularios);
  private readonly injector = inject(Injector);
  private readonly foco = signal<FocoDoLink>(this.rota.snapshot.fragment ? 'a-resolver' : 'livre');

  /** Abre o destino do link e devolve o sinal do que ele ainda faz com o foco da abertura. */
  acompanhar(instancias: Signal<readonly FormularioDoCandidatoComponent[]>): Signal<FocoDoLink> {
    const ancora = this.rota.snapshot.fragment;
    if (ancora) this.atender(ancora, instancias);
    return this.foco.asReadonly();
  }

  private atender(
    ancora: string,
    instancias: Signal<readonly FormularioDoCandidatoComponent[]>,
  ): void {
    let resolvida = false;
    effect(() => {
      if (resolvida || !this.preenchimento.pronto()) return;
      const formularios = instancias().map(passosNaAncora);
      resolvida = true;
      const destino = destinoDaAncora(ancora, formularios);
      if (!destino) return this.foco.set('livre');
      this.foco.set('atendendo');
      untracked(() => this.abrir(destino));
    });
  }

  private abrir(destino: DestinoDaAncora): void {
    this.preenchimento.irAoFormulario(destino.formulario, (formulario) => {
      const foco = destino.enviar
        ? () => this.raiz.nativeElement.querySelector<HTMLElement>(`#${ANCORA_DE_ENVIO}`)
        : undefined;
      formulario.navegacao.irAoPasso(destino.passo, foco, destino.enviar);
    });
    this.encerrarDepoisDoDesenho();
  }

  /** Na fase `read`: quem decide o foco neste desenho ainda encontra o link em atendimento. */
  private encerrarDepoisDoDesenho(): void {
    afterNextRender({ read: () => this.foco.set('livre') }, { injector: this.injector });
  }
}

function passosNaAncora(instancia: FormularioDoCandidatoComponent): PassosDoFormularioNaAncora {
  return {
    formulario: instancia.noProcesso()?.codigo ?? '',
    passos: instancia.navegacao.chaves(),
  };
}
