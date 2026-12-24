import { FormControl, FormGroup, FormRecord } from '@angular/forms';
import type { ResultadoDoDocumento } from '@uniplus/shared-data/selecao';

import type { RespostasDaConferencia } from '../cadastro/conferencia';

export type FormularioDoDocumento = FormGroup<{
  resultado: FormControl<ResultadoDoDocumento | ''>;
  motivoId: FormControl<string>;
  texto: FormControl<string>;
  itensDoEdital: FormControl<readonly string[]>;
  itemEmDigitacao: FormControl<string>;
  dataDeEmissao: FormControl<string>;
  dataDeVencimento: FormControl<string>;
}>;

export type FormularioDoParecer = FormGroup<{
  documentos: FormRecord<FormularioDoDocumento>;
  motivoFavoravelId: FormControl<string>;
  textoDoAceite: FormControl<string>;
}>;

/** Os campos do formulário e as respostas da lista de conferência, que têm estado próprio. */
export type ValoresDoParecer = ReturnType<FormularioDoParecer['getRawValue']> & {
  readonly conferencia: RespostasDaConferencia;
};
export type ValoresDoDocumento = ReturnType<FormularioDoDocumento['getRawValue']>;

function textoVazio(): FormControl<string> {
  return new FormControl('', { nonNullable: true });
}

function formularioDoDocumento(): FormularioDoDocumento {
  return new FormGroup({
    resultado: new FormControl<ResultadoDoDocumento | ''>('', { nonNullable: true }),
    motivoId: textoVazio(),
    texto: textoVazio(),
    itensDoEdital: new FormControl<readonly string[]>([], { nonNullable: true }),
    itemEmDigitacao: textoVazio(),
    dataDeEmissao: textoVazio(),
    dataDeVencimento: textoVazio(),
  });
}

export function novoFormularioDoParecer(): FormularioDoParecer {
  return new FormGroup({
    documentos: new FormRecord<FormularioDoDocumento>({}),
    motivoFavoravelId: textoVazio(),
    textoDoAceite: textoVazio(),
  });
}

/**
 * Cria os campos que faltam e nunca retira: o que foi digitado em um documento que saiu da lista
 * continua guardado, e volta se ele voltar.
 */
export function acrescentarCampos(
  formulario: FormularioDoParecer,
  itemIds: readonly string[],
): void {
  const { documentos } = formulario.controls;
  for (const id of itemIds.filter((novo) => !documentos.contains(novo))) {
    documentos.addControl(id, formularioDoDocumento());
  }
}
