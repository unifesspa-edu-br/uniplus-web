import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import {
  SelectComponent,
  TextareaComponent,
  type UiSelectOption,
} from '@uniplus/shared-ui/components';

import type { ErrosDoAceite } from './erros-do-parecer';
import { PEDIDO_COM_TUDO_ACEITO, TAMANHO_MAXIMO_DO_TEXTO } from './pontos-a-decidir';

export interface CamposDoAceite {
  readonly motivoFavoravelId: FormControl<string>;
  readonly textoDoAceite: FormControl<string>;
}

/** O que se pede quando todos os documentos são aceitos. */
@Component({
  selector: 'sel-bloco-do-aceite',
  standalone: true,
  imports: [ReactiveFormsModule, SelectComponent, TextareaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-grid form-grid--1col">
      <h2>Aceite de todos os documentos</h2>
      @if (pedido.motivoFavoravel) {
        <ui-select
          fieldLabel="Motivo favorável"
          placeholderText="Escolha o motivo"
          [formControl]="campos().motivoFavoravelId"
          [isRequired]="true"
          [choices]="motivos()"
          [invalid]="!!erros().motivoFavoravelId"
          [errorMessage]="erros().motivoFavoravelId ?? ''"
        />
      }
      @if (pedido.textoDoAceite) {
        <ui-textarea
          fieldLabel="Justificativa do aceite"
          [formControl]="campos().textoDoAceite"
          [isRequired]="true"
          [hint]="caracteres() + ' de ' + maximo + ' caracteres'"
          [invalid]="!!erros().textoDoAceite"
          [errorMessage]="erros().textoDoAceite ?? ''"
        />
      }
    </section>
  `,
})
export class BlocoDoAceiteComponent {
  readonly campos = input.required<CamposDoAceite>();
  readonly motivos = input.required<UiSelectOption[]>();
  readonly caracteres = input.required<number>();
  readonly erros = input<ErrosDoAceite>({});
  protected readonly pedido = PEDIDO_COM_TUDO_ACEITO;
  protected readonly maximo = TAMANHO_MAXIMO_DO_TEXTO.toLocaleString('pt-BR');
}
