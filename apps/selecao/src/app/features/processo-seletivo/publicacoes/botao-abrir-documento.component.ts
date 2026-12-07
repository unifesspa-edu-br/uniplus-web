import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { DocumentoDoAtoDto } from '@uniplus/shared-data/selecao';

import { nomeDoDocumento } from './apresentacao-do-ato';

@Component({
  selector: 'sel-botao-abrir-documento',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './botao-abrir-documento.component.html',
  styleUrl: './botao-abrir-documento.component.css',
})
export class BotaoAbrirDocumentoComponent {
  readonly documento = input.required<DocumentoDoAtoDto>();
  readonly tipo = input.required<string>();
  readonly texto = input<string>();
  readonly abrindo = input<string | null>(null);
  readonly abrir = output<string>();

  protected readonly nomeDoDocumento = nomeDoDocumento;

  protected solicitarAbertura(): void {
    if (this.abrindo() !== null) return;
    this.abrir.emit(this.documento().documentoAPublicarId);
  }
}
