import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TextInputComponent } from '@uniplus/shared-ui/components';

import { recusaDoTermo, type BuscaNosCadastros } from './busca-nos-cadastros';

/**
 * O campo da busca, o botão e a quantidade encontrada. O preenchimento automático e a correção
 * ortográfica do navegador ficam desligados para o termo não ser guardado nem enviado por ele.
 */
@Component({
  selector: 'sel-busca-nos-cadastros',
  standalone: true,
  imports: [ReactiveFormsModule, TextInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="form-grid form-grid--1col"
      aria-label="Busca de cadastros"
      autocomplete="off"
      spellcheck="false"
      (submit)="buscar($event)"
    >
      <ui-text-input
        fieldLabel="Nome ou número da inscrição"
        inputType="search"
        hint="Parte do nome ou do número, de 3 a 100 caracteres."
        [formControl]="termo"
        [invalid]="recusa() !== ''"
        [errorMessage]="recusa()"
      />
      <div>
        <button type="submit" class="btn btn--secondary">Buscar</button>
      </div>
      <p role="status">{{ busca().situacao() }}</p>
      @if (busca().ativa() && !busca().semResultado()) {
        <div>
          <button type="button" class="btn btn--tertiary" (click)="limpar()">Limpar busca</button>
        </div>
      }
    </form>
  `,
})
export class BuscaNosCadastrosComponent {
  readonly busca = input.required<BuscaNosCadastros>();
  /** A pessoa trocou o que a tabela mostra: buscou ou limpou a busca. */
  readonly buscaMudou = output<void>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly termo = new FormControl('', { nonNullable: true });
  protected readonly recusa = signal('');

  constructor() {
    this.termo.valueChanges.pipe(takeUntilDestroyed()).subscribe((termo) => {
      if (this.recusa()) this.recusa.set(recusaDoTermo(termo));
    });
  }

  /** Esvazia o campo e volta à lista; o foco vai para o campo, porque o botão acionado sai. */
  limpar(): void {
    this.busca().limpar();
    this.termo.setValue('');
    this.recusa.set('');
    this.host.nativeElement.querySelector('input')?.focus();
    this.buscaMudou.emit();
  }

  protected buscar(evento: Event): void {
    evento.preventDefault();
    const termo = this.termo.value.trim();
    this.recusa.set(recusaDoTermo(termo));
    if (this.recusa()) return;
    this.busca().buscar(termo);
    this.buscaMudou.emit();
  }
}
