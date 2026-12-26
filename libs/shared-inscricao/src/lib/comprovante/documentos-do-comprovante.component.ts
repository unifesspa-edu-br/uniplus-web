import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  DadoDirective,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';
import type { DocumentoExibido } from './documentos-do-comprovante';

@Component({
  selector: 'insc-documentos-do-comprovante',
  standalone: true,
  imports: [DadoDirective, ListaDeDadosComponent, SecaoDeDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  templateUrl: './documentos-do-comprovante.component.html',
  styles: `
    code {
      overflow-wrap: anywhere;
    }
  `,
})
export class DocumentosDoComprovanteComponent {
  readonly documentos = input.required<readonly DocumentoExibido[]>();
}
