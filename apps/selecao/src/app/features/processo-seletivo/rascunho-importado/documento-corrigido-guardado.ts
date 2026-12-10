import { Injectable, signal } from '@angular/core';

@Injectable()
export class DocumentoCorrigidoGuardado {
  private readonly textoGuardado = signal<string | null>(null);
  private readonly _lendo = signal(false);
  readonly lendo = this._lendo.asReadonly();
  readonly texto = this.textoGuardado.asReadonly();

  iniciarLeitura(): void {
    this._lendo.set(true);
  }

  terminarLeitura(): void {
    this._lendo.set(false);
  }

  guardar(texto: string): void {
    this.textoGuardado.set(texto);
  }

  descartar(): void {
    this.textoGuardado.set(null);
  }
}
