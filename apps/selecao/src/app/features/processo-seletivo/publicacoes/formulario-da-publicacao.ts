import {
  FormControl,
  FormGroup,
  Validators,
  type AbstractControl,
  type ValidatorFn,
} from '@angular/forms';
import { distinctUntilChanged, merge, skip, startWith, type Observable } from 'rxjs';

import { hojeNoFusoInstitucional } from '../wizard/shared/fuso-institucional';
import type { CampoDoFormulario } from './campos-da-publicacao';

const NUMERO_TAMANHO_MAXIMO = 60;
const ASSINANTE_TAMANHO_MAXIMO = 200;
const MOTIVO_TAMANHO_MAXIMO = 1000;

/** O que o modo e o tipo escolhido tornam obrigatório no formulário. */
export interface ExigenciasDoFormulario {
  readonly motivoDaCorrecao: boolean;
  readonly atoCorrigido: boolean;
  readonly tipoDoAto: boolean;
  readonly confirmacaoDaPolitica: boolean;
  readonly confirmacaoSemCalculo: boolean;
}

function textoDoFormulario(
  valorInicial: string,
  ...validators: ValidatorFn[]
): FormControl<string> {
  return new FormControl(valorInicial, { nonNullable: true, validators });
}

function caixaDesmarcada(): FormControl<boolean> {
  return new FormControl(false, { nonNullable: true });
}

function caixasDeConfirmacao() {
  return {
    politicaDeDivulgacaoConfirmada: caixaDesmarcada(),
    publicacaoSemCalculoConfirmada: caixaDesmarcada(),
  };
}

export function criarFormularioDaPublicacao() {
  return new FormGroup({
    tipoAtoCodigo: textoDoFormulario('', Validators.required),
    numero: textoDoFormulario('', Validators.maxLength(NUMERO_TAMANHO_MAXIMO)),
    dataDoAto: textoDoFormulario(hojeNoFusoInstitucional(), Validators.required),
    assinante: textoDoFormulario(
      '',
      Validators.required,
      Validators.maxLength(ASSINANTE_TAMANHO_MAXIMO),
    ),
    atoCorrigidoId: textoDoFormulario(''),
    motivoDaCorrecao: textoDoFormulario('', Validators.maxLength(MOTIVO_TAMANHO_MAXIMO)),
    ...caixasDeConfirmacao(),
  });
}

export type FormularioDaPublicacao = ReturnType<typeof criarFormularioDaPublicacao>;

/** Cada abertura começa de um formulário em branco, com a data de hoje na data do ato. */
export function esvaziar(formulario: FormularioDaPublicacao): void {
  formulario.reset({
    tipoAtoCodigo: '',
    numero: '',
    dataDoAto: hojeNoFusoInstitucional(),
    assinante: '',
    atoCorrigidoId: '',
    motivoDaCorrecao: '',
    politicaDeDivulgacaoConfirmada: false,
    publicacaoSemCalculoConfirmada: false,
  });
}

/** O campo que só aparece na tela quando a exigência dele vale; os demais aparecem sempre. */
const EXIGENCIA_DO_CAMPO: Partial<Record<CampoDoFormulario, keyof ExigenciasDoFormulario>> = {
  motivoDaCorrecao: 'motivoDaCorrecao',
  atoCorrigidoId: 'atoCorrigido',
  tipoAtoCodigo: 'tipoDoAto',
  politicaDeDivulgacaoConfirmada: 'confirmacaoDaPolitica',
  publicacaoSemCalculoConfirmada: 'confirmacaoSemCalculo',
};

/** Se o campo aparece na tela com as exigências do modo e do tipo escolhido. */
export function campoVisivel(
  exigencias: ExigenciasDoFormulario,
  campo: CampoDoFormulario,
): boolean {
  const exigencia = EXIGENCIA_DO_CAMPO[campo];
  return exigencia === undefined || exigencias[exigencia];
}

/** Liga ou desliga a obrigatoriedade dos campos que dependem do modo e do tipo escolhido. */
export function ajustarObrigatoriedade(
  formulario: FormularioDaPublicacao,
  exigencias: ExigenciasDoFormulario,
): void {
  const { controls } = formulario;
  trocarObrigatoriedade(controls.motivoDaCorrecao, exigencias.motivoDaCorrecao);
  trocarObrigatoriedade(controls.atoCorrigidoId, exigencias.atoCorrigido);
  trocarObrigatoriedade(controls.tipoAtoCodigo, exigencias.tipoDoAto);
  exigirMarcada(controls.politicaDeDivulgacaoConfirmada, exigencias.confirmacaoDaPolitica);
  exigirMarcada(controls.publicacaoSemCalculoConfirmada, exigencias.confirmacaoSemCalculo);
}

function exigirMarcada(caixa: FormControl<boolean>, exigida: boolean): void {
  trocarObrigatoriedade(caixa, exigida, Validators.requiredTrue);
}

function trocarObrigatoriedade<T extends string | boolean>(
  controle: FormControl<T>,
  obrigatorio: boolean,
  validador: ValidatorFn = Validators.required,
): void {
  // Revalidar sem necessidade apagaria do campo a recusa do servidor.
  if (controle.hasValidator(validador) === obrigatorio) return;
  if (obrigatorio) {
    controle.addValidators(validador);
  } else {
    controle.removeValidators(validador);
  }
  controle.updateValueAndValidity({ emitEvent: false });
}

/**
 * A recusa do servidor vale para o envio que a causou: ao reenviar, só a validação da tela barra e
 * quem confere de novo é a API. Sem `emitEvent`, o descarte não conta como edição.
 */
export function descartarRecusasDoServidor(formulario: FormularioDaPublicacao): void {
  for (const controle of Object.values(formulario.controls)) {
    if (controle.hasError('servidor')) controle.updateValueAndValidity({ emitEvent: false });
  }
}

/** Prende a cada campo recusado todas as mensagens do servidor e o toca para elas aparecerem. */
export function marcarRecusasDoServidor(
  formulario: FormularioDaPublicacao,
  dosCampos: ReadonlyMap<CampoDoFormulario, readonly string[]>,
): void {
  for (const [campo, mensagens] of dosCampos) {
    const controle = formulario.controls[campo];
    controle.setErrors({ ...controle.errors, servidor: { mensagem: mensagens.join(' ') } });
    controle.markAsTouched();
  }
}

/**
 * Emite quando a pessoa muda um dado da publicação: a confirmação de publicar sem cálculo vale para
 * os dados que ela viu ao marcá-la.
 */
export function mudancasDosDados(formulario: FormularioDaPublicacao): Observable<unknown> {
  const todos: readonly AbstractControl<unknown>[] = Object.values(formulario.controls);
  const dados = todos.filter(
    (controle) => controle !== formulario.controls.publicacaoSemCalculoConfirmada,
  );
  return merge(
    ...dados.map((controle) =>
      controle.valueChanges.pipe(startWith(controle.value), distinctUntilChanged(), skip(1)),
    ),
  );
}
