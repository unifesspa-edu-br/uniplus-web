import { signal } from '@angular/core';
import { proximoAviso, type AvisoAoLeitorDeTela } from './aviso-ao-leitor-de-tela';

export class AnunciadorAoLeitorDeTela {
  private readonly estado = signal<AvisoAoLeitorDeTela>(proximoAviso(''));
  readonly aviso = this.estado.asReadonly();

  dizer(texto: string): void {
    this.estado.update((anterior) => proximoAviso(texto, anterior));
  }
}
