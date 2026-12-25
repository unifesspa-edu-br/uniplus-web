import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Os tipos de deficiência que a pessoa informou, numa célula de tabela. */
@Component({
  selector: 'sel-deficiencias-informadas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (deficiencia of deficiencias(); track deficiencia.codigo) {
      <span class="deficiencia">{{ deficiencia.nome }}</span>
    } @empty {
      <span aria-hidden="true">–</span><span class="sr-only">Nenhuma informada</span>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .deficiencia {
      display: block;
    }
  `,
})
export class DeficienciasInformadasComponent {
  readonly deficiencias = input.required<
    readonly { readonly codigo: string; readonly nome: string }[] | null | undefined
  >();
}
