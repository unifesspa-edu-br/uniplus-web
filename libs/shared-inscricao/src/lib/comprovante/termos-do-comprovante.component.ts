import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SecaoDeDocumentoComponent } from '@uniplus/shared-ui/components';

interface TermoAceito {
  readonly formularioCodigo: string;
  readonly codigo: string;
  readonly nome: string;
}

@Component({
  selector: 'insc-termos-do-comprovante',
  standalone: true,
  imports: [SecaoDeDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  template: `
    @if (termos().length > 0) {
      <ui-secao-de-documento titulo="Termos aceitos" largura="inteira">
        <ul class="u-list">
          @for (termo of termos(); track termo.formularioCodigo + ':' + termo.codigo) {
            <li>{{ termo.nome }}</li>
          }
        </ul>
        @if (aceitosEm(); as quando) {
          <p class="u-body-sm">Aceitos no envio de {{ quando }}.</p>
        }
      </ui-secao-de-documento>
    }
  `,
})
export class TermosDoComprovanteComponent {
  readonly termos = input.required<readonly TermoAceito[]>();
  readonly aceitosEm = input<string | null>(null);
}
