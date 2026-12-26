import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  CodigoDeVerificacaoComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';

@Component({
  selector: 'insc-codigo-do-comprovante',
  standalone: true,
  imports: [CodigoDeVerificacaoComponent, SecaoDeDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  template: `
    <ui-secao-de-documento titulo="Código de verificação" largura="inteira">
      <ui-codigo-de-verificacao [codigo]="codigo()" />
      <p class="u-body-sm">
        Este código identifica exatamente o conteúdo deste comprovante. Qualquer alteração no que
        foi enviado gera um código diferente.
      </p>
    </ui-secao-de-documento>
  `,
})
export class CodigoDoComprovanteComponent {
  readonly codigo = input.required<string>();
}
