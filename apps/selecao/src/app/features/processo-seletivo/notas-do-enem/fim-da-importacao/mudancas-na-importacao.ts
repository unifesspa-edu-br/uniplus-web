import { Injectable, signal } from '@angular/core';
import type { ApiResult } from '@uniplus/shared-core/http';
import { falhaIncerta } from '../recusas-do-enem';

/**
 * Conta o que muda a importação: um arquivo importado, um envio gerado, um conflito decidido. A
 * seção do fim da importação relê quando o número muda.
 */
@Injectable({ providedIn: 'root' })
export class MudancasNaImportacao {
  private readonly contador = signal(0);
  readonly revisao = this.contador.asReadonly();

  /** A recusa não muda nada; no resultado incerto a mudança pode ter sido feita. */
  registrar(resultado: ApiResult<unknown>): void {
    if (resultado.ok || falhaIncerta(resultado.problem))
      this.contador.update((numero) => numero + 1);
  }
}
