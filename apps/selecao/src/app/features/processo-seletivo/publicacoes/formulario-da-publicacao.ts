import { computed, effect, ElementRef, inject, untracked, type Signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';

import {
  TAMANHO_MAXIMO_DO_ASSINANTE_DO_ATO,
  TAMANHO_MAXIMO_DO_NUMERO_DO_ATO,
} from '@uniplus/shared-data/envio-de-documentos';
import { hojeNoFusoInstitucional } from '@uniplus/shared-utils';
import type { CampoDoFormulario } from './campos-da-publicacao';
import type { ModoDaPublicacao } from './modo-da-publicacao';
import type { TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import { LeituraParaPublicar } from './resultado-da-classificacao/leitura-para-publicar.service';

const MOTIVO_TAMANHO_MAXIMO = 1000;

function obrigatorioSemEspacos(controle: AbstractControl<string>): ValidationErrors | null {
  return controle.value.trim() === '' ? { required: true } : null;
}

/** O que o modo e o tipo escolhido tornam obrigatório no formulário. */
export interface ExigenciasDoFormulario {
  readonly motivoDaCorrecao: boolean;
  readonly atoCorrigido: boolean;
  readonly tipoDoAto: boolean;
  readonly confirmacaoDaPolitica: boolean;
  /** `false` onde o ato não declara quem assina; os demais atos o pedem. */
  readonly assinante?: boolean;
}

function textoDoFormulario(
  valorInicial: string,
  ...validators: ValidatorFn[]
): FormControl<string> {
  return new FormControl(valorInicial, { nonNullable: true, validators });
}

export function criarFormularioDaPublicacao() {
  return new FormGroup({
    tipoAtoCodigo: textoDoFormulario('', Validators.required),
    numero: textoDoFormulario('', Validators.maxLength(TAMANHO_MAXIMO_DO_NUMERO_DO_ATO)),
    dataDoAto: textoDoFormulario(hojeNoFusoInstitucional(), Validators.required),
    assinante: textoDoFormulario(
      '',
      obrigatorioSemEspacos,
      Validators.maxLength(TAMANHO_MAXIMO_DO_ASSINANTE_DO_ATO),
    ),
    atoCorrigidoId: textoDoFormulario(''),
    motivoDaCorrecao: textoDoFormulario('', Validators.maxLength(MOTIVO_TAMANHO_MAXIMO)),
    politicaDeDivulgacaoConfirmada: new FormControl(false, { nonNullable: true }),
  });
}

export type FormularioDaPublicacao = ReturnType<typeof criarFormularioDaPublicacao>;

type ContextoDaPublicacao = {
  aberto: Signal<boolean>;
  processoId: Signal<string>;
  modo: Signal<ModoDaPublicacao | null>;
};

export function acompanharAssinanteDoDocumento(
  formulario: FormularioDaPublicacao,
  documentoDoSistema: Signal<boolean>,
  semResposta: Signal<boolean>,
  contexto: ContextoDaPublicacao,
): void {
  acompanharContextoDoAssinante(formulario, contexto);
  acompanharFocoDoAssinante(contexto);
  effect(() => {
    const comDocumento = documentoDoSistema();
    untracked(() => aplicarEstadoDoAssinante(formulario, semResposta, comDocumento));
  });
}

function acompanharFocoDoAssinante(contexto: ContextoDaPublicacao): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const leitura = inject(LeituraParaPublicar);
  effect(() => {
    if (contexto.aberto() && !leitura.mostrarAssinante(contexto.processoId(), contexto.modo()))
      focarOrientacaoDoAssinante(host);
  });
}

function aplicarEstadoDoAssinante(
  formulario: FormularioDaPublicacao,
  semResposta: Signal<boolean>,
  comDocumento: boolean,
): void {
  if (comDocumento) formulario.controls.assinante.disable({ emitEvent: false });
  else if (!semResposta()) formulario.controls.assinante.enable({ emitEvent: false });
}

function focarOrientacaoDoAssinante(host: HTMLElement): void {
  const campo = host.querySelector<HTMLInputElement>('#pub-assinante');
  if (campo && campo.ownerDocument.activeElement === campo) {
    host.querySelector<HTMLElement>('#pub-orientacao-assinante')?.focus();
  }
}

function identidadeDaPublicacao(contexto: ContextoDaPublicacao) {
  return computed(
    () => {
      const modo = contexto.modo();
      return [
        contexto.aberto(),
        contexto.processoId(),
        modo?.tipo,
        modo?.tipo === 'previsto' ? modo.item.id : modo?.tipo === 'correcao' ? modo.ato.id : null,
      ];
    },
    { equal: (anterior, atual) => anterior.every((valor, indice) => valor === atual[indice]) },
  );
}

function acompanharContextoDoAssinante(
  formulario: FormularioDaPublicacao,
  contexto: ContextoDaPublicacao,
): void {
  const identidade = identidadeDaPublicacao(contexto);
  let anterior: ReturnType<typeof identidade> | undefined;
  effect(() => {
    const atual = identidade();
    if (anterior && (!atual[0] || (anterior[0] && atual[0]))) {
      untracked(() => formulario.controls.assinante.reset('', { emitEvent: false }));
    }
    anterior = atual;
  });
}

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
  });
}

export function iniciarFormularioVazio(
  formulario: FormularioDaPublicacao,
  modo: ModoDaPublicacao | null,
  tipos: readonly TipoAtoPublicadoDto[],
): void {
  esvaziar(formulario);
  if (modo?.tipo === 'correcao' && tipos.length === 1) {
    formulario.controls.tipoAtoCodigo.setValue(tipos[0].codigo);
  }
}

/** O campo que só aparece na tela quando a exigência dele vale; os demais aparecem sempre. */
const EXIGENCIA_DO_CAMPO: Partial<Record<CampoDoFormulario, keyof ExigenciasDoFormulario>> = {
  motivoDaCorrecao: 'motivoDaCorrecao',
  atoCorrigidoId: 'atoCorrigido',
  tipoAtoCodigo: 'tipoDoAto',
  politicaDeDivulgacaoConfirmada: 'confirmacaoDaPolitica',
  assinante: 'assinante',
};

/** Se o campo aparece na tela com as exigências do modo e do tipo escolhido. */
export function campoVisivel(
  exigencias: ExigenciasDoFormulario,
  campo: CampoDoFormulario,
): boolean {
  const exigencia = EXIGENCIA_DO_CAMPO[campo];
  return exigencia === undefined || exigencias[exigencia] !== false;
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
  trocarObrigatoriedade(controls.assinante, exigencias.assinante !== false, obrigatorioSemEspacos);
  trocarObrigatoriedade(
    controls.politicaDeDivulgacaoConfirmada,
    exigencias.confirmacaoDaPolitica,
    Validators.requiredTrue,
  );
}

function trocarObrigatoriedade<T extends string | boolean>(
  controle: FormControl<T>,
  obrigatorio: boolean,
  validador: ValidatorFn = Validators.required,
): void {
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
