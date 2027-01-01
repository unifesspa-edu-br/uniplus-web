import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import type { DocumentoDoReexame } from './documento-do-reexame';

/** O que já se sabia do documento: a recusa anterior e os arquivos que não abrem. */
@Component({
  selector: 'sel-contexto-do-documento',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col' },
  template: `
    @if (documento().recusaAnterior; as recusa) {
      <div class="form-grid form-grid--1col">
        <p>Por que não foi aceito no parecer</p>
        <ui-valor-em-consulta
          rotulo="Motivo"
          seVazio="Não informado"
          [valor]="recusa.motivo?.descricao"
        />
        <ui-valor-em-consulta
          rotulo="Texto da decisão"
          seVazio="Não informado"
          [valor]="recusa.texto"
        />
        <ui-valor-em-consulta
          rotulo="Itens do edital"
          seVazio="Nenhum"
          [valor]="recusa.itensDoEdital"
        />
      </div>
    }
    @if (documento().arquivosFechados.length > 0) {
      <ul class="u-list">
        @for (arquivo of documento().arquivosFechados; track arquivo.arquivoId) {
          <li>{{ arquivo.rotulo }}: {{ arquivo.situacao }}</li>
        }
      </ul>
    }
  `,
})
export class ContextoDoDocumentoComponent {
  readonly documento = input.required<DocumentoDoReexame>();
}
