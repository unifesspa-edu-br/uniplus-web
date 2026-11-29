import { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * Texto só de espaços é texto em branco: `Validators.required` o aceita, mas o envio apara o valor
 * e a API recusa o vazio. Este validador marca o campo como obrigatório antes do envio.
 */
export function obrigatorioNaoEmBranco(
  controle: AbstractControl<string | null>,
): ValidationErrors | null {
  return (controle.value ?? '').trim() === '' ? { required: true } : null;
}
