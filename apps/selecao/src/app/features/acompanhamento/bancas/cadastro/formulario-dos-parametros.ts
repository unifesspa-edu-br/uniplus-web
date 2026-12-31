import { FormControl, FormGroup, Validators, type ValidatorFn } from '@angular/forms';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { PedidoDosParametrosDaEntrevista } from '@uniplus/shared-data/selecao';

import {
  AJUDA_DA_ANTECEDENCIA,
  AJUDA_DA_DURACAO,
  AJUDA_DA_TOLERANCIA_DA_BANCA,
  AJUDA_DA_TOLERANCIA_DA_PESSOA_CANDIDATA,
  ANTECEDENCIA_INVALIDA,
  FALTA_A_DURACAO,
  TOLERANCIA_INVALIDA,
} from './textos-do-cadastro';

/** Os parâmetros como a consulta os traz: a duração também pode ainda não ter sido informada. */
export interface ParametrosEmVigor {
  readonly duracaoEmMinutos: number | null;
  readonly toleranciaDeAtrasoDaPessoaCandidataEmMinutos: number | null;
  readonly toleranciaDeAtrasoDaBancaEmMinutos: number | null;
  readonly antecedenciaMinimaDeAvisoEmHoras: number | null;
  readonly discussaoGravada: boolean | null;
}

export interface CampoDosParametros {
  readonly nome: 'duracao' | 'toleranciaDaPessoaCandidata' | 'toleranciaDaBanca' | 'antecedencia';
  readonly rotulo: string;
  readonly obrigatorio: boolean;
  readonly ajuda: string;
  readonly invalido: string;
}

export const CAMPOS_DOS_PARAMETROS: readonly CampoDosParametros[] = [
  {
    nome: 'duracao',
    rotulo: 'Duração em minutos',
    obrigatorio: true,
    ajuda: AJUDA_DA_DURACAO,
    invalido: FALTA_A_DURACAO,
  },
  {
    nome: 'toleranciaDaPessoaCandidata',
    rotulo: 'Tolerância de atraso da pessoa candidata, em minutos',
    obrigatorio: false,
    ajuda: AJUDA_DA_TOLERANCIA_DA_PESSOA_CANDIDATA,
    invalido: TOLERANCIA_INVALIDA,
  },
  {
    nome: 'toleranciaDaBanca',
    rotulo: 'Tolerância de atraso da banca, em minutos',
    obrigatorio: false,
    ajuda: AJUDA_DA_TOLERANCIA_DA_BANCA,
    invalido: TOLERANCIA_INVALIDA,
  },
  {
    nome: 'antecedencia',
    rotulo: 'Antecedência mínima do aviso ao remarcar, em horas',
    obrigatorio: false,
    ajuda: AJUDA_DA_ANTECEDENCIA,
    invalido: ANTECEDENCIA_INVALIDA,
  },
];

const A_PARTIR_DE_UM = /^[1-9]\d{0,3}$/;
const A_PARTIR_DE_ZERO = /^\d{1,4}$/;

function texto(...validadores: ValidatorFn[]): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators: validadores });
}

export function formularioDosParametros() {
  return new FormGroup({
    duracao: texto(Validators.required, Validators.pattern(A_PARTIR_DE_UM)),
    toleranciaDaPessoaCandidata: texto(Validators.pattern(A_PARTIR_DE_ZERO)),
    toleranciaDaBanca: texto(Validators.pattern(A_PARTIR_DE_ZERO)),
    antecedencia: texto(Validators.pattern(A_PARTIR_DE_ZERO)),
    discussaoGravada: new FormControl(true, { nonNullable: true }),
  });
}

export type FormularioDosParametros = ReturnType<typeof formularioDosParametros>;

export function preencherParametros(
  formulario: FormularioDosParametros,
  parametros: ParametrosEmVigor,
): void {
  const digitado = (valor: number | null) => (valor === null ? '' : String(valor));
  formulario.reset({
    duracao: digitado(parametros.duracaoEmMinutos),
    toleranciaDaPessoaCandidata: digitado(parametros.toleranciaDeAtrasoDaPessoaCandidataEmMinutos),
    toleranciaDaBanca: digitado(parametros.toleranciaDeAtrasoDaBancaEmMinutos),
    antecedencia: digitado(parametros.antecedenciaMinimaDeAvisoEmHoras),
    discussaoGravada: parametros.discussaoGravada ?? true,
  });
}

/** As duas tolerâncias são recusadas pelo mesmo código: quem diz qual é o campo da recusa. */
export function recusasDasTolerancias(problema: ProblemDetails | null | undefined) {
  const campos: Partial<Record<CampoDosParametros['nome'], string>> = {};
  for (const { field, message } of problema?.errors ?? []) {
    if (field === 'toleranciaDeAtrasoDaPessoaCandidataEmMinutos')
      campos.toleranciaDaPessoaCandidata = message;
    if (field === 'toleranciaDeAtrasoDaBancaEmMinutos') campos.toleranciaDaBanca = message;
  }
  return campos;
}

/** Só com o formulário válido: a duração é obrigatória. */
export function pedidoDosParametros(
  formulario: FormularioDosParametros,
): PedidoDosParametrosDaEntrevista {
  const digitado = formulario.getRawValue();
  const numero = (valor: string) => (valor === '' ? null : Number(valor));
  return {
    duracaoEmMinutos: Number(digitado.duracao),
    toleranciaDeAtrasoDaPessoaCandidataEmMinutos: numero(digitado.toleranciaDaPessoaCandidata),
    toleranciaDeAtrasoDaBancaEmMinutos: numero(digitado.toleranciaDaBanca),
    antecedenciaMinimaDeAvisoEmHoras: numero(digitado.antecedencia),
    discussaoGravada: digitado.discussaoGravada,
  };
}
