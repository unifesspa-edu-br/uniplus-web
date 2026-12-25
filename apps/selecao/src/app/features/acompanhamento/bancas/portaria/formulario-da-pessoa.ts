import { FormControl, FormGroup, Validators, type AbstractControl } from '@angular/forms';
import { cpfValidator } from '@uniplus/shared-data/utils';
import { digitosDoTelefone } from '@uniplus/shared-utils';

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
    cpf: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, cpfValidator],
    }),
    ...camposDoContato(),
  });
}

export type FormularioDaPessoa = ReturnType<typeof formularioDaPessoa>;
