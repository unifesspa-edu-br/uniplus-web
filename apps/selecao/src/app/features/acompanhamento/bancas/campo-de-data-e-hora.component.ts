import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  input,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule, type FormControl, type ValidationErrors } from '@angular/forms';
import { idsDeDescricao } from '@uniplus/shared-utils';

/** O que dizer quando a data ou a hora foi digitada pela metade. */
export const MENSAGEM_DE_DATA_INCOMPLETA = 'Complete a data e a hora, ou apague o campo.';

let semente = 0;

/**
 * Campo de data e hora do fuso institucional, com o rótulo, a ajuda e a recusa ligados ao campo
 * para o leitor de tela. `erro` vazio quer dizer sem recusa.
 */
@Component({
  selector: 'sel-campo-de-data-e-hora',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field" [class.is-error]="erro() !== ''">
      <span class="field__label" [class.is-required]="obrigatorio()">{{ rotulo() }}</span>
      <input
        #entrada
        type="datetime-local"
        class="input"
        [formControl]="controle()"
        [attr.aria-required]="obrigatorio() ? 'true' : null"
        [attr.aria-invalid]="erro() !== '' ? 'true' : null"
        [attr.aria-describedby]="descritoPor()"
        (input)="reavaliar()"
      />
      <span class="field__hint" [id]="idDaAjuda">{{ ajuda() }}</span>
      @if (erro() !== '') {
        <span class="field__error" [id]="idDoErro">{{ erro() }}</span>
      }
    </label>
  `,
})
export class CampoDeDataEHoraComponent implements OnInit, OnDestroy {
  readonly rotulo = input.required<string>();
  readonly controle = input.required<FormControl<string>>();
  readonly obrigatorio = input(false);
  readonly ajuda = input('Hora de Belém.');
  readonly erro = input('');

  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('entrada');
  private readonly id = `sel-data-e-hora-${++semente}`;
  protected readonly idDaAjuda = `${this.id}-ajuda`;
  protected readonly idDoErro = `${this.id}-erro`;
  protected readonly descritoPor = computed(() =>
    idsDeDescricao(this.idDaAjuda, this.erro() === '' ? null : this.idDoErro),
  );

  /** Uma data digitada pela metade chega ao controle como vazia; o erro `incompleta` a distingue de vazio. */
  ngOnInit(): void {
    this.controle().addValidators(this.dataIncompleta);
  }

  ngOnDestroy(): void {
    this.controle().removeValidators(this.dataIncompleta);
  }

  private readonly dataIncompleta = (): ValidationErrors | null =>
    this.entrada()?.nativeElement.validity.badInput ? { incompleta: true } : null;

  protected reavaliar(): void {
    this.controle().updateValueAndValidity();
  }
}
