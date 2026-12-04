import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { EditorDeTextoFormatadoComponent } from '@uniplus/shared-ui/editor-de-texto-formatado';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, EditorDeTextoFormatadoComponent],
  templateUrl: './demonstracao-do-editor.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemonstracaoDoEditorPage {
  protected readonly texto = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });
}
