import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import {
  SelectComponent,
  TextareaComponent,
  type UiSelectOption,
} from '@uniplus/shared-ui/components';

import type { ErrosDoAceite } from './erros-do-parecer';
import { TAMANHO_MAXIMO_DO_TEXTO } from '../../comum-das-bancas/regras-do-parecer';

export interface CamposDoAceite {
  readonly motivoFavoravelId: FormControl<string>;
  readonly textoDoAceite: FormControl<string>;
}

let semente = 0;

/** O que se pede quando as exigências do edital ficam atendidas. */
@Component({
  selector: 'sel-bloco-do-aceite',
  standalone: true,
  imports: [ReactiveFormsModule, SelectComponent, TextareaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="form-grid form-grid--1col"
      role="group"
      [attr.aria-labelledby]="id + '-titulo'"
      [attr.aria-describedby]="comDocumentoNaoAceito() ? id + '-motivo-do-bloco' : null"
    >
      <h2 [id]="id + '-titulo'">Aceite do cadastro</h2>
      @if (comDocumentoNaoAceito()) {
        <p [id]="id + '-motivo-do-bloco'">
          As exigências do edital foram atendidas mesmo com documento não aceito. Informe o motivo e
          a justificativa do aceite.
        </p>
      }
      <ui-select
        fieldLabel="Motivo favorável"
        placeholderText="Escolha o motivo"
        [formControl]="campos().motivoFavoravelId"
        [isRequired]="true"
        [choices]="motivos()"
        [invalid]="!!erros().motivoFavoravelId"
        [errorMessage]="erros().motivoFavoravelId ?? ''"
      />
      <ui-textarea
        fieldLabel="Justificativa do aceite"
        [formControl]="campos().textoDoAceite"
        [isRequired]="true"
        [hint]="caracteres() + ' de ' + maximo + ' caracteres'"
        [invalid]="!!erros().textoDoAceite"
        [errorMessage]="erros().textoDoAceite ?? ''"
      />
    </section>
  `,
})
export class BlocoDoAceiteComponent {
  readonly campos = input.required<CamposDoAceite>();
  readonly motivos = input.required<UiSelectOption[]>();
  readonly caracteres = input.required<number>();
  readonly erros = input<ErrosDoAceite>({});
  readonly comDocumentoNaoAceito = input(false);
  protected readonly id = `sel-aceite-${++semente}`;
  protected readonly maximo = TAMANHO_MAXIMO_DO_TEXTO.toLocaleString('pt-BR');
}
