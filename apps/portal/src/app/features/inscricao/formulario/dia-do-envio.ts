import { Injectable, inject } from '@angular/core';

import { AcompanhamentoDoDia } from './acompanhamento-do-dia';
import { LeituraDaInscricao } from './leitura-da-inscricao';

/** O dia do envio na página da inscrição, que recomeça a cada leitura dela. Provido pela página. */
@Injectable()
export class DiaDoEnvio extends AcompanhamentoDoDia {
  constructor() {
    super(inject(LeituraDaInscricao));
  }
}
