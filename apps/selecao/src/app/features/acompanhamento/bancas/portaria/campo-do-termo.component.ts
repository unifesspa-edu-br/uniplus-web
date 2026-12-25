import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FileUploadComponent, erroDoCampo, type RecusaVista } from '@uniplus/shared-ui/components';

import type { TermoAssinado } from './termo-assinado';
import { FALTA_CONFERIR, FALTA_O_TERMO } from './textos-da-portaria';

/** O anexo do PDF assinado e a conferência da assinatura. */
@Component({
  selector: 'sel-campo-do-termo',
  imports: [FileUploadComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-file-upload
      fieldLabel="Termo assinado (PDF)"
      acceptedFileTypes=".pdf"
      acceptLabel="PDF"
      [allowedMimeTypes]="tipos"
      [maxSizeMb]="20"
      [isRequired]="true"
      [disabled]="desabilitado()"
      [selectedFile]="termo().arquivo()"
      (selectedFileChange)="termo().escolher($event)"
      [mensagemExterna]="erroDoArquivo() || null"
    />
    @let erro = erroDaConferencia();
    <div class="field" [class.is-error]="erro !== ''">
      <label class="checkbox">
        <input
          type="checkbox"
          [formControl]="termo().conferi"
          [attr.disabled]="desabilitado() ? '' : null"
          [attr.aria-invalid]="erro !== '' ? 'true' : null"
          [attr.aria-describedby]="erro !== '' ? idBase() + '-conferi' : null"
        />
        <span class="checkbox__box" aria-hidden="true"></span>
        Conferi a assinatura do gov.br
      </label>
      @if (erro !== '') {
        <span class="field__error" [id]="idBase() + '-conferi'">{{ erro }}</span>
      }
    </div>
  `,
  styleUrl: './portarias.css',
})
export class CampoDoTermoComponent {
  readonly termo = input.required<TermoAssinado>();
  readonly recusa = input.required<RecusaVista>();
  /** A pessoa já tentou enviar: o que falta passa a ser dito. */
  readonly cobrar = input(false);
  readonly desabilitado = input(false);
  readonly idBase = input.required<string>();

  protected readonly tipos = ['application/pdf'];

  protected readonly erroDoArquivo = computed(() => {
    const termo = this.termo();
    const falta = this.cobrar() && termo.arquivo() === null && termo.enviado() === null;
    return (
      termo.falhaDoArquivo() || erroDoCampo(this.recusa(), 'arquivo', falta ? FALTA_O_TERMO : '')
    );
  });

  protected erroDaConferencia(): string {
    return this.cobrar() && !this.termo().conferi.value ? FALTA_CONFERIR : '';
  }
}
