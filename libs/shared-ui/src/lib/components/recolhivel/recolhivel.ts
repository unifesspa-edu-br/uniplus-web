import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

let sementeDoRecolhivel = 0;

/**
 * Um bloco que abre e fecha pelo título: o botão do título diz, por `aria-expanded`, se o conteúdo
 * está à vista, e a seta que gira mostra o mesmo sem depender de cor. Serve ao conteúdo de consulta
 * que alongaria a tela se ficasse sempre aberto.
 */
@Component({
  selector: 'ui-recolhivel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="recolhivel" [attr.aria-labelledby]="tituloId">
      <h3 class="recolhivel__titulo" [id]="tituloId" [attr.aria-level]="nivel()">
        <button
          type="button"
          class="recolhivel__alternar"
          [attr.aria-expanded]="aberto()"
          [attr.aria-controls]="corpoId"
          (click)="aberto.set(!aberto())"
        >
          <span class="recolhivel__seta" aria-hidden="true"></span>
          <span>{{ titulo() }}</span>
        </button>
      </h3>
      <div class="recolhivel__corpo" [id]="corpoId" [hidden]="!aberto()">
        <ng-content />
      </div>
    </section>
  `,
})
export class RecolhivelComponent {
  private readonly semente = (sementeDoRecolhivel += 1);

  readonly titulo = input.required<string>();
  /** Se o bloco está aberto: o título o alterna, e quem hospeda também pode abri-lo depois. */
  readonly aberto = model(false);
  /** O nível de título anunciado; nulo, o do próprio elemento (3). */
  readonly nivel = input<number | null>(null);

  protected readonly tituloId = `ui-recolhivel-${this.semente}`;
  protected readonly corpoId = `ui-recolhivel-${this.semente}-corpo`;
}
