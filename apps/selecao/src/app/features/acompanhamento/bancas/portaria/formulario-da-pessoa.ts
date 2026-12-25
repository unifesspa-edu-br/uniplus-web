import { FormControl, FormGroup, Validators, type AbstractControl } from '@angular/forms';
import { isValidCpf } from '@uniplus/shared-data/utils';
import { digitosDoTelefone } from '@uniplus/shared-utils';

const cpfComDigitosValidos = ({ value }: AbstractControl<string>) =>
  isValidCpf(value) ? null : { cpfInvalido: true };

const telefoneComDdd = ({ value }: AbstractControl<string>) =>
  digitosDoTelefone(value) === null ? { telefoneInvalido: true } : null;

/** O telefone e o e-mail de contato, como a inclusão e a mudança de contato os pedem. */
function camposDoContato() {
  return {
    telefone: new FormControl('', { nonNullable: true, validators: [telefoneComDdd] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  };
}

export function formularioDoContato() {
  return new FormGroup(camposDoContato());
}

export function formularioDaPessoa() {
  return new FormGroup({
    cpf: new FormControl('', { nonNullable: true, validators: [cpfComDigitosValidos] }),
    ...camposDoContato(),
    conferi: new FormControl(false, { nonNullable: true }),
  });
}

export type FormularioDaPessoa = ReturnType<typeof formularioDaPessoa>;
