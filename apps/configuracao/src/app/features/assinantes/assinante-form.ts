import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import type { CadastrarAssinanteRequest } from '@uniplus/shared-data/configuracao';
import { isValidCpf } from '@uniplus/shared-data/utils';
import { digitosDoTelefone } from '@uniplus/shared-utils';
import {
  ateCaracteres,
  controlNameFromBackendField,
  controleDeTexto,
  mensagemDeErroDoControle,
  obrigatorioNaoEmBranco,
} from '../../shared/formulario';

export interface AssinanteForm {
  nome: FormControl<string>;
  cpf: FormControl<string>;
  email: FormControl<string>;
  telefone: FormControl<string>;
}

export type CampoDoAssinante = keyof AssinanteForm;
export type ValoresDoAssinante = ReturnType<FormGroup<AssinanteForm>['getRawValue']>;

const FORMATOS: Readonly<Partial<Record<CampoDoAssinante, string>>> = {
  cpf: 'Informe um CPF válido.',
  email: 'Informe um endereço de e-mail válido.',
  telefone:
    'Informe o telefone com DDD: 10 dígitos no fixo, ou 11 no celular, com 9 depois do DDD.',
};

/** A API ainda não dá código próprio à recusa do telefone: o formato é conferido aqui. */
function telefoneValido({ value }: AbstractControl<string>): ValidationErrors | null {
  return value && digitosDoTelefone(value) === null ? { telefone: true } : null;
}

function cpfValido({ value }: AbstractControl<string>): ValidationErrors | null {
  return value && !isValidCpf(value) ? { cpfInvalido: true } : null;
}

export function criarFormularioDeAssinante(): FormGroup<AssinanteForm> {
  return new FormGroup<AssinanteForm>({
    nome: controleDeTexto(obrigatorioNaoEmBranco, ateCaracteres(200)),
    cpf: controleDeTexto(Validators.required, cpfValido),
    email: controleDeTexto(obrigatorioNaoEmBranco, Validators.email),
    telefone: controleDeTexto(obrigatorioNaoEmBranco, telefoneValido),
  });
}

export function valoresEmBrancoDoAssinante(): ValoresDoAssinante {
  return { nome: '', cpf: '', email: '', telefone: '' };
}

export function dadosDoCadastro(valores: ValoresDoAssinante): CadastrarAssinanteRequest {
  return {
    nome: valores.nome.trim(),
    cpf: valores.cpf,
    email: valores.email.trim(),
    telefone: digitosDoTelefone(valores.telefone) ?? valores.telefone.trim(),
  };
}

export function controleDoCampoDoAssinante(campo: string): CampoDoAssinante | null {
  const campos: ReadonlySet<string> = new Set(Object.keys(valoresEmBrancoDoAssinante()));
  return controlNameFromBackendField<CampoDoAssinante>(campo, campos);
}

/** A mensagem do campo; o valor fora do formato diz o que se espera. */
export function erroDoCampoDoAssinante(
  form: FormGroup<AssinanteForm>,
  campo: CampoDoAssinante,
): string | null {
  const controle = form.controls[campo];
  const mensagem = mensagemDeErroDoControle(controle);
  const foraDoFormato = ['cpfInvalido', 'email', 'telefone'].some((erro) =>
    controle.hasError(erro),
  );
  return mensagem !== null && foraDoFormato ? (FORMATOS[campo] ?? mensagem) : mensagem;
}
