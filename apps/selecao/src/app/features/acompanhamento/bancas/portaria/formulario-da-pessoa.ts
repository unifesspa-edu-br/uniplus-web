import { FormControl, FormGroup, Validators, type AbstractControl } from '@angular/forms';
import { isValidCpf } from '@uniplus/shared-data/utils';
import { digitosDoTelefone } from '@uniplus/shared-utils';

const cpfComDigitosValidos = ({ value }: AbstractControl<string>) =>
  isValidCpf(value) ? null : { cpfInvalido: true };

const telefoneComDdd = ({ value }: AbstractControl<string>) =>
  digitosDoTelefone(value) === null ? { telefoneInvalido: true } : null;

export function formularioDaPessoa() {
  return new FormGroup({
    cpf: new FormControl('', { nonNullable: true, validators: [cpfComDigitosValidos] }),
    telefone: new FormControl('', { nonNullable: true, validators: [telefoneComDdd] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    conferi: new FormControl(false, { nonNullable: true }),
  });
}

export type FormularioDaPessoa = ReturnType<typeof formularioDaPessoa>;
