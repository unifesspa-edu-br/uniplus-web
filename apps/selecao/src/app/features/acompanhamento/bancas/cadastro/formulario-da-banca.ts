import {
  FormArray,
  FormControl,
  FormGroup,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';
import type { DadosDaBancaCadastrada, PeriodoDeTrabalho } from '@uniplus/shared-data/selecao';
import { campoDoInstante, instanteDoCampo } from '@uniplus/shared-utils';

export const LIMITE_DO_NOME = 100;
export const LIMITE_DO_LOCAL = 300;

/** Uma faixa de trabalho como se digita: a chamada como texto e as horas do fuso institucional. */
export interface CamposDoPeriodo {
  readonly chamada: FormControl<string>;
  readonly inicio: FormControl<string>;
  readonly termino: FormControl<string>;
}

export type FormularioDoPeriodo = FormGroup<CamposDoPeriodo>;

export type FormularioDaBanca = FormGroup<{
  readonly nome: FormControl<string>;
  readonly local: FormControl<string>;
  readonly periodos: FormArray<FormularioDoPeriodo>;
}>;

const texto = (valor = '', ...validadores: ValidatorFn[]) =>
  new FormControl(valor, { nonNullable: true, validators: validadores });

/** Só há o que comparar com as duas pontas preenchidas; a falta de uma é do próprio campo. */
function terminoDepoisDoInicio(periodo: AbstractControl): ValidationErrors | null {
  const inicio = instanteDoCampo(periodo.get('inicio')?.value ?? '');
  const termino = instanteDoCampo(periodo.get('termino')?.value ?? '');
  if (inicio === null || termino === null) return null;
  return Date.parse(termino) > Date.parse(inicio) ? null : { terminoAntesDoInicio: true };
}

const CHAMADA_VALIDA = [Validators.required, Validators.pattern(/^\s*[1-9]\d*\s*$/)];

const campoDeHora = (instante?: string) =>
  texto(instante ? campoDoInstante(instante) : '', Validators.required);

export function novoPeriodo(
  organizadaEmChamadas: boolean,
  periodo?: PeriodoDeTrabalho,
): FormularioDoPeriodo {
  const daChamada = organizadaEmChamadas ? CHAMADA_VALIDA : [];
  return new FormGroup(
    {
      chamada: texto(periodo?.numeroDaChamada?.toString(), ...daChamada),
      inicio: campoDeHora(periodo?.iniciaEm),
      termino: campoDeHora(periodo?.terminaEm),
    },
    { validators: terminoDepoisDoInicio },
  );
}

export function novoFormularioDaBanca(): FormularioDaBanca {
  const nome = texto('', Validators.required, Validators.maxLength(LIMITE_DO_NOME));
  const local = texto('', Validators.maxLength(LIMITE_DO_LOCAL));
  return new FormGroup({ nome, local, periodos: new FormArray<FormularioDoPeriodo>([]) });
}

/** Deixa o formulário com o cadastro dado, ou vazio para uma banca nova. */
export function preencherFormulario(
  formulario: FormularioDaBanca,
  organizadaEmChamadas: boolean,
  dados?: DadosDaBancaCadastrada,
): void {
  const { nome, local, periodos } = formulario.controls;
  nome.reset(dados?.nome ?? '');
  local.reset(dados?.local ?? '');
  periodos.clear();
  for (const periodo of dados?.periodosDeTrabalho ?? []) {
    periodos.push(novoPeriodo(organizadaEmChamadas, periodo));
  }
}

function periodoDigitado(
  periodo: FormularioDoPeriodo,
  organizadaEmChamadas: boolean,
): PeriodoDeTrabalho {
  const { chamada, inicio, termino } = periodo.getRawValue();
  return {
    ...(organizadaEmChamadas && { numeroDaChamada: Number(chamada) }),
    iniciaEm: instanteDoCampo(inicio) ?? '',
    terminaEm: instanteDoCampo(termino) ?? '',
  };
}

/** O que se manda à API a partir de um formulário já conferido. */
export function dadosDoFormulario(
  formulario: FormularioDaBanca,
  organizadaEmChamadas: boolean,
): DadosDaBancaCadastrada {
  const { nome, local, periodos } = formulario.controls;
  return {
    nome: nome.value.trim(),
    local: local.value.trim() || null,
    periodosDeTrabalho: periodos.controls.map((periodo) =>
      periodoDigitado(periodo, organizadaEmChamadas),
    ),
  };
}
