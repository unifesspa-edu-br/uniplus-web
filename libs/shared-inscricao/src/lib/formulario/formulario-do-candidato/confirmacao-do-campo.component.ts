import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { type EstadoDaConfirmacao, rotuloDaConfirmacao } from './confirmacao-do-campo';

/**
 * A segunda digitação de um campo: o rótulo, o controle, a explicação de por que o rascunho a pede de
 * novo e o erro. Quem decide se ela aparece e o que há de errado é quem hospeda.
 */
@Component({
  selector: 'insc-confirmacao-do-campo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'field' },
  template: `
    <label class="field__label" [for]="id()">{{ rotuloCompleto() }}</label>
    <input
      class="input"
      autocomplete="off"
      [id]="id()"
      [type]="tipo()"
      [attr.required]="exigida() ? '' : null"
      [attr.aria-required]="exigida() ? 'true' : null"
      [attr.inputmode]="modoDeEntrada()"
      [value]="estado().texto"
      [attr.aria-invalid]="erro() ? 'true' : null"
      [attr.aria-describedby]="descricao()"
      (input)="digitar($event)"
    />
    @if (estado().naoGuardadaNoRascunho) {
      <span class="field__hint" [id]="id() + '-rascunho'"
        >Confirme de novo. A confirmação não fica guardada no rascunho.</span
      >
    }
    @if (erro(); as mensagem) {
      <span class="field__error" [id]="id() + '-erro'">{{ mensagem }}</span>
    }
  `,
})
export class ConfirmacaoDoCampoComponent {
  readonly id = input.required<string>();
  /** O rótulo do campo que se confirma. */
  readonly rotulo = input.required<string>();
  readonly estado = input.required<EstadoDaConfirmacao>();
  readonly tipo = input.required<string>();
  readonly modoDeEntrada = input<string | null>(null);
  readonly exigida = input(false);
  /** A seção já foi dada como concluída: a confirmação em branco passa a ser erro. */
  readonly mostrarPendencia = input(false);

  readonly confirmada = output<string>();

  protected readonly rotuloCompleto = computed(() => rotuloDaConfirmacao(this.rotulo()));
  /** A que não confere aparece na hora; a que falta, só com a pendência da seção. */
  protected readonly erro = computed(() => {
    switch (this.estado().problema) {
      case 'diverge':
        return 'A confirmação não confere com a resposta.';
      case 'em-branco':
        return this.mostrarPendencia() ? `${this.rotuloCompleto()} digitando o mesmo valor.` : null;
      default:
        return null;
    }
  });
  protected readonly descricao = computed(() =>
    idsDeDescricao(
      this.estado().naoGuardadaNoRascunho ? `${this.id()}-rascunho` : null,
      this.erro() ? `${this.id()}-erro` : null,
    ),
  );

  protected digitar(evento: Event): void {
    this.confirmada.emit((evento.target as HTMLInputElement).value);
  }
}
