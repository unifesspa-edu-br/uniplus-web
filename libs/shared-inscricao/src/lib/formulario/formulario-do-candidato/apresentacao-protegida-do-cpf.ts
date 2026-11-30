import { signal, type Signal } from '@angular/core';
import { cpfCompleto, ehCpfMascarado, mascararCpf } from '@uniplus/shared-utils';

/** Mantém a edição integral e protege o CPF quando o campo perde o foco. */
export class ApresentacaoProtegidaDoCpf {
  private readonly emFoco = signal(false);

  constructor(private readonly deCpf: Signal<boolean>) {}

  exibir(texto: string): string {
    return this.deCpf() && !this.emFoco() && cpfCompleto(texto) ? mascararCpf(texto) : texto;
  }

  focar(evento: FocusEvent, texto: string): void {
    this.emFoco.set(true);
    this.prepararEdicao(evento, texto);
  }

  prepararEdicao(evento: Event, texto: string): void {
    const entrada = evento.target as HTMLInputElement;
    if (this.deCpf() && ehCpfMascarado(texto)) entrada.select();
  }

  sair(): void {
    this.emFoco.set(false);
  }
}
