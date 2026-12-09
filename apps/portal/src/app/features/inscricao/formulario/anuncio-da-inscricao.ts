import { Injectable, signal } from '@angular/core';
import { type AvisoAoLeitorDeTela, proximoAviso } from '@uniplus/shared-inscricao/formulario';

/** O resultado das ações da inscrição, anunciado pela região única da página. */
@Injectable()
export class AnuncioDaInscricao {
  private readonly estado = signal<AvisoAoLeitorDeTela>(proximoAviso(''));
  readonly aviso = this.estado.asReadonly();

  dizer(texto: string): void {
    this.estado.update((atual) => proximoAviso(texto, atual));
  }

  limpar(): void {
    this.estado.update((atual) => proximoAviso('', atual));
  }
}
