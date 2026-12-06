import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FileUploadComponent, type ArquivoEmEnvio } from '@uniplus/shared-ui/components';

@Component({
  selector: 'cfg-modelo-documento-linha-de-envio',
  imports: [FileUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-file-upload
      [fieldLabel]="'Arquivo ' + item().id"
      [itens]="[item()]"
      [disabled]="true"
      (itemRetirado)="retirar.emit($event)"
    />
  `,
})
export class ModeloDocumentoLinhaDeEnvioComponent {
  readonly item = input.required<ArquivoEmEnvio>();
  readonly retirar = output<string>();
}
