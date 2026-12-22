import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import type {
  AlterarAssinanteRequest,
  CadastrarAssinanteRequest,
} from '@uniplus/shared-data/configuracao';
import { isValidCpf } from '@uniplus/shared-data/utils';
import { digitosDoTelefone, formatarTelefone } from '@uniplus/shared-utils';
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

const CAMPOS_DA_ALTERACAO = ['nome', 'email', 'telefone'] as const;
export type ValoresDaAlteracao = Pick<ValoresDoAssinante, (typeof CAMPOS_DA_ALTERACAO)[number]>;

/**
 * Leva ao formulário o que foi lido, sem sobrescrever o que a pessoa já mudou em relação à leitura
 * anterior. Devolve a leitura no formato do formulário.
 */
export function aplicarValoresLidos(
  form: FormGroup<AssinanteForm>,
  lidos: ValoresDaAlteracao,
  anteriores: ValoresDaAlteracao | null,
): ValoresDaAlteracao {
  const atuais = { ...lidos, telefone: formatarTelefone(lidos.telefone) };
  for (const campo of CAMPOS_DA_ALTERACAO) {
    const controle = form.controls[campo];
    if (anteriores === null || controle.value === anteriores[campo]) {
      controle.setValue(atuais[campo]);
    }
  }
  return { nome: atuais.nome, email: atuais.email, telefone: atuais.telefone };
}

/** Só os campos que mudaram, como a API os recebe; `null` quando nada mudou. */
export function alteracaoDosDados(
  valores: ValoresDoAssinante,
  lidos: ValoresDaAlteracao,
): AlterarAssinanteRequest | null {
  const antes = dadosDoCadastro({ ...lidos, cpf: '' });
  const depois = dadosDoCadastro(valores);
  const mudados = CAMPOS_DA_ALTERACAO.filter((campo) => depois[campo] !== antes[campo]);
  if (mudados.length === 0) return null;
  return Object.fromEntries(mudados.map((campo) => [campo, depois[campo]]));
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
