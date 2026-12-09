import type { AbstractControl, ValidationErrors } from '@angular/forms';

/** O envio apara as pontas; somente espaços entre caracteres impedem o envio. */
export function semEspacosInternos(
  controle: AbstractControl<string | null>,
): ValidationErrors | null {
  return /\S\s+\S/u.test(controle.value ?? '') ? { espacosInternos: true } : null;
}
