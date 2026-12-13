import { Injectable, signal } from '@angular/core';

@Injectable()
export class EntradasInvalidasDaRetificacao {
  private readonly entradas = signal<ReadonlyMap<string, string>>(new Map());

  marcar(id: string, mensagem: string): void {
    this.entradas.update((atuais) => new Map(atuais).set(id, mensagem));
  }

  limpar(id: string): void {
    this.entradas.update((atuais) => {
      const novas = new Map(atuais);
      novas.delete(id);
      return novas;
    });
  }

  limparTudo(): void {
    this.entradas.set(new Map());
  }

  primeira(): { id: string; mensagem: string } | undefined {
    const entrada = this.entradas().entries().next().value;
    return entrada ? { id: entrada[0], mensagem: entrada[1] } : undefined;
  }

  temAlguma(): boolean {
    return this.entradas().size > 0;
  }
}
