import { Injectable, inject } from '@angular/core';

import { AcompanhamentoDoDia } from '../formulario/acompanhamento-do-dia';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

/** O dia do envio na página da convocação, que recomeça a cada leitura dela. Provido pela página. */
@Injectable()
export class DiaDaConvocacao extends AcompanhamentoDoDia {
  constructor() {
    super(inject(LeituraDaConvocacao));
  }
}
