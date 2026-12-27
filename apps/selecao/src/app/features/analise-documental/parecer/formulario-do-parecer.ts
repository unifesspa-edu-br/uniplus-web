import { FormControl, FormGroup, FormRecord } from '@angular/forms';

import {
  textoVazio,
  type FormularioDoDocumento,
  type ValoresDosDocumentos,
} from '../../comum-das-bancas/formulario-do-documento';
import type { RespostasDaConferencia } from '../cadastro/conferencia';

export type FormularioDoParecer = FormGroup<{
  documentos: FormRecord<FormularioDoDocumento>;
  motivoFavoravelId: FormControl<string>;
  textoDoAceite: FormControl<string>;
}>;

/** Os campos do formulário e as respostas da lista de conferência, que têm estado próprio. */
export interface ValoresDoParecer {
  readonly documentos: ValoresDosDocumentos;
  readonly motivoFavoravelId: string;
  readonly textoDoAceite: string;
  readonly conferencia: RespostasDaConferencia;
}

export function novoFormularioDoParecer(
  documentos: FormRecord<FormularioDoDocumento>,
): FormularioDoParecer {
  return new FormGroup({
    documentos,
    motivoFavoravelId: textoVazio(),
    textoDoAceite: textoVazio(),
  });
}
