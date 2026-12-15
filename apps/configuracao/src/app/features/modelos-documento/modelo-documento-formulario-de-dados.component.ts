import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  ComboboxComponent,
  RecusaDoCampoComponent,
  type UiComboboxGroup,
} from '@uniplus/shared-ui/components';

import {
  type DadosDoFormularioDoModelo,
  AJUDA_NOME_MODELO,
  AJUDA_DESCRICAO_MODELO,
  LIMITE_NOME_MODELO,
  LIMITE_DESCRICAO_MODELO,
} from './modelo-documento-formulario';
import { mensagemDeErroDoControle, recusasDoControle } from '../../shared/formulario';
import { ROTULO_TIPO_DE_DOCUMENTO, BUSCA_TIPO_DE_DOCUMENTO } from './tipos-para-modelos.service';
import { ORIENTACAO_TIPO_BLOQUEADO } from './regras-do-modelo-de-documento';

@Component({
  selector: 'cfg-modelo-documento-formulario-de-dados',
  imports: [ReactiveFormsModule, ComboboxComponent, RecusaDoCampoComponent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-drawer__campos" [formGroup]="form()">
      <div class="field" [class.is-error]="invalido('nome')">
        <label class="field__label is-required" for="nome-modelo">Nome do modelo</label>
        <input
          class="input"
          id="nome-modelo"
          formControlName="nome"
          required
          [attr.maxlength]="limiteNome"
          aria-describedby="ajuda-nome erro-nome"
          [attr.aria-invalid]="invalido('nome')"
        />
        <p class="field__hint" id="ajuda-nome">{{ ajudaNome }}</p>
        <p class="field__error field__live" id="erro-nome">
          <ng-container *ngTemplateOutlet="erroCampo; context: { $implicit: 'nome' }" />
        </p>
      </div>
      <div class="field" [class.is-error]="invalido('descricao')">
        <label class="field__label" for="descricao-modelo">Descrição</label>
        <textarea
          class="textarea"
          id="descricao-modelo"
          rows="8"
          formControlName="descricao"
          [attr.maxlength]="limiteDescricao"
          aria-describedby="ajuda-descricao erro-descricao"
          [attr.aria-invalid]="invalido('descricao')"
        ></textarea>
        <p class="field__hint" id="ajuda-descricao">
          {{ ajudaDescricao }}
        </p>
        <p class="field__error field__live" id="erro-descricao">
          <ng-container *ngTemplateOutlet="erroCampo; context: { $implicit: 'descricao' }" />
        </p>
      </div>
      <div class="field" [class.is-error]="invalido('tipoDeDocumentoId')">
        <label class="field__label is-required" [for]="tipo.campoId">{{
          ROTULO_TIPO_DE_DOCUMENTO
        }}</label>
        <ui-combobox
          #tipo
          [rotulo]="ROTULO_TIPO_DE_DOCUMENTO"
          [placeholder]="BUSCA_TIPO_DE_DOCUMENTO"
          [grupos]="grupos()"
          [value]="form().controls.tipoDeDocumentoId.value"
          [disabled]="bloqueado()"
          [obrigatorio]="true"
          [invalido]="invalido('tipoDeDocumentoId')"
          descritoPor="ajuda-tipo erro-tipo"
          (valueChange)="alterarTipo($event)"
        />
        <p class="field__hint" id="ajuda-tipo">
          @if (tipoAtivo()) {
            {{ orientacaoTipoBloqueado }}
          } @else {
            Pesquise pelo nome ou código.
          }
        </p>
        <p class="field__error field__live" id="erro-tipo">
          <ng-container
            *ngTemplateOutlet="erroCampo; context: { $implicit: 'tipoDeDocumentoId' }"
          />
        </p>
      </div>
    </div>
    <ng-template #erroCampo let-campo>
      @if (invalido(campo)) {
        @if (recusasDoCampo(campo).length) {
          <ui-recusa-do-campo [recusas]="recusasDoCampo(campo)" />
        } @else {
          {{ mensagemDoCampo(campo) }}
        }
      }
    </ng-template>
  `,
})
export class ModeloDocumentoFormularioDeDadosComponent {
  readonly form = input.required<FormGroup<DadosDoFormularioDoModelo>>();
  readonly grupos = input.required<readonly UiComboboxGroup[]>();
  readonly bloqueado = input(false);
  readonly tipoAtivo = input(false);
  readonly enviado = input(false);

  protected alterarTipo(valor: string): void {
    const controle = this.form().controls.tipoDeDocumentoId;
    controle.setValue(valor);
    controle.markAsDirty();
  }

  protected readonly limiteNome = LIMITE_NOME_MODELO;
  protected readonly limiteDescricao = LIMITE_DESCRICAO_MODELO;
  protected readonly orientacaoTipoBloqueado = ORIENTACAO_TIPO_BLOQUEADO;

  protected readonly ajudaNome = AJUDA_NOME_MODELO;
  protected readonly ajudaDescricao = AJUDA_DESCRICAO_MODELO;
  protected readonly ROTULO_TIPO_DE_DOCUMENTO = ROTULO_TIPO_DE_DOCUMENTO;
  protected readonly BUSCA_TIPO_DE_DOCUMENTO = BUSCA_TIPO_DE_DOCUMENTO;

  protected recusasDoCampo(campo: keyof DadosDoFormularioDoModelo) {
    return recusasDoControle(this.form().controls[campo]);
  }

  protected mensagemDoCampo(campo: keyof DadosDoFormularioDoModelo): string | null {
    return mensagemDeErroDoControle(this.form().controls[campo]);
  }

  protected invalido(campo: keyof DadosDoFormularioDoModelo): boolean {
    return this.enviado() && this.form().controls[campo].invalid;
  }
}
