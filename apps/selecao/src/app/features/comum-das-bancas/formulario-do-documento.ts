import { FormControl, FormGroup, FormRecord } from '@angular/forms';
import type { ResultadoDoDocumento } from '@uniplus/shared-data/selecao';

export type FormularioDoDocumento = FormGroup<{
  resultado: FormControl<ResultadoDoDocumento | ''>;
  motivoId: FormControl<string>;
  texto: FormControl<string>;
  itensDoEdital: FormControl<readonly string[]>;
  itemEmDigitacao: FormControl<string>;
  dataDeEmissao: FormControl<string>;
  dataDeVencimento: FormControl<string>;
}>;

export type ValoresDoDocumento = ReturnType<FormularioDoDocumento['getRawValue']>;
/** Os valores de cada documento, pelo identificador do item. */
export type ValoresDosDocumentos = Readonly<Record<string, ValoresDoDocumento>>;

export function textoVazio(): FormControl<string> {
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

/**
 * Cria os campos que faltam e nunca retira: o que foi digitado em um documento que saiu da lista
 * continua guardado, e volta se ele voltar.
 */
export function acrescentarCampos(
  campos: FormRecord<FormularioDoDocumento>,
  itemIds: readonly string[],
): void {
  for (const id of itemIds.filter((novo) => !campos.contains(novo))) {
    campos.addControl(id, formularioDoDocumento());
  }
}
