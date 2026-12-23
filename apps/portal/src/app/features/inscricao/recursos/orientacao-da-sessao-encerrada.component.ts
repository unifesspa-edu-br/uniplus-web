import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { AuthService, SessaoEncerrada } from '@uniplus/shared-auth/bootstrap';
import { AlertComponent } from '@uniplus/shared-ui/components';

/**
 * A sessão terminou com o texto na tela: entrar de novo recarrega a página, e a pessoa precisa copiá-lo
 * antes. O aviso geral de sessão encerrada é um diálogo que cobre a página; quando ele fecha, o foco vem
 * para cá, para o leitor de tela ler a orientação.
 */
@Component({
  selector: 'ptl-orientacao-da-sessao-encerrada',
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.sessaoEncerrada()) {
      <div
        #orientacao
        role="group"
        aria-label="Sua sessão terminou"
        aria-describedby="recurso-sessao-encerrada"
        tabindex="-1"
      >
        <ui-alert variant="warning" heading="Sua sessão terminou" [dynamic]="false">
          <p id="recurso-sessao-encerrada">
            O que você escreveu continua nesta página. Copie o texto antes de entrar novamente: ao
            entrar, ele sai da página. Depois, confira nos recursos da inscrição o que foi recebido.
          </p>
        </ui-alert>
      </div>
    }
  `,
})
export class OrientacaoDaSessaoEncerradaComponent {
  protected readonly auth = inject(AuthService);
  private readonly sessao = inject(SessaoEncerrada);
  private readonly injector = inject(Injector);
  private readonly orientacao = viewChild<ElementRef<HTMLElement>>('orientacao');
  private avisoEstavaAberto = false;

  constructor() {
    effect(() => {
      const aberto = this.sessao.aberto();
      const acabouDeFechar = this.avisoEstavaAberto && !aberto;
      this.avisoEstavaAberto = aberto;
      if (acabouDeFechar && this.auth.sessaoEncerrada()) this.focarDepoisDoDialogo();
    });
  }

  /** O diálogo devolve o foco ao campo quando fecha; só depois disso o foco pode vir para cá. */
  private focarDepoisDoDialogo(): void {
    afterNextRender(() => this.orientacao()?.nativeElement.focus(), { injector: this.injector });
  }
}
