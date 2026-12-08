import { Directive, ElementRef, forwardRef, HostListener, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface DataDigitada {
  readonly texto: string;
  readonly incompleta: boolean;
}

@Directive({
  selector: 'input[selDataDigitada]',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DataDigitadaDirective),
      multi: true,
    },
  ],
})
export class DataDigitadaDirective implements ControlValueAccessor {
  private readonly elemento = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private atual: DataDigitada = { texto: '', incompleta: false };
  private aoAlterar: (valor: DataDigitada) => void = () => undefined;
  private aoVisitar: () => void = () => undefined;

  writeValue(valor: DataDigitada): void {
    this.atual = valor;
    if (valor.incompleta && this.elemento.validity.badInput) return;
    if (this.elemento.value !== valor.texto || this.elemento.validity.badInput)
      this.elemento.value = valor.texto;
  }

  registerOnChange(funcao: (valor: DataDigitada) => void): void {
    this.aoAlterar = funcao;
  }
  registerOnTouched(funcao: () => void): void {
    this.aoVisitar = funcao;
  }
  setDisabledState(desabilitado: boolean): void {
    this.elemento.disabled = desabilitado;
  }

  @HostListener('input')
  ler(): void {
    const incompleta = this.elemento.validity.badInput;
    this.atual = {
      texto: incompleta ? this.atual.texto : this.elemento.value.replace(/\.000$/, ''),
      incompleta,
    };
    this.aoAlterar(this.atual);
  }

  @HostListener('keyup')
  conferir(): void {
    if (this.elemento.validity.badInput !== this.atual.incompleta) this.ler();
  }

  @HostListener('blur')
  visitar(): void {
    this.conferir();
    this.aoVisitar();
  }
}
