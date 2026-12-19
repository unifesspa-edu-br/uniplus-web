import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import type { CriarCalendarioDiasUteisCommand } from '@uniplus/shared-data/configuracao';
import { diaDoCalendario } from '@uniplus/shared-utils';
import { controlNameFromBackendField, mensagemDeErroDoControle } from '../../shared/formulario';
import { type DiaNaoUtilFormGroup, textoNormalizado } from './calendario-dias-uteis.util';
import {
  coberturaDe,
  coberturaOrdenada,
  coberturaValida,
  dataForaDaCobertura,
  DATA_INVALIDA,
  FIM_ANTES_DO_INICIO,
  PRIMEIRO_DIA_OBRIGATORIO,
  ULTIMO_DIA_OBRIGATORIO,
  type CoberturaDoCalendario,
} from './cobertura-do-calendario';
import { comandoDoDiaNaoUtil, type GrupoDoDia, type RestricoesDaData } from './dia-nao-util-form';

export interface CalendarioForm {
  versaoDoCalendario: FormControl<string>;
  inicioDaCobertura: FormControl<string>;
  fimDaCobertura: FormControl<string>;
  diasNaoUteis: FormArray<FormGroup<DiaNaoUtilFormGroup>>;
}

export const VERSAO_DATASET_MAXIMO = 60;
const CAMPOS_DO_CABECALHO = new Set(['versaoDoCalendario', 'inicioDaCobertura', 'fimDaCobertura']);

/**
 * O que identifica um dia para a regra de duplicidade: a mesma data só se repete em abrangência ou
 * região diferentes. Sem os campos que a identificam, o dia ainda não pode ser comparado.
 */
export function chaveDeDuplicidade(grupo: GrupoDoDia): string | null {
  const { data, abrangencia, codigoMunicipio, uf } = grupo.controls;
  if (!data.value || !abrangencia.value) {
    return null;
  }
  if (abrangencia.value === 'MUNICIPAL') {
    const municipio = codigoMunicipio.value?.trim();
    return municipio ? `${data.value}|MUNICIPAL|${municipio}` : null;
  }
  if (abrangencia.value === 'ESTADUAL') {
    const sigla = uf.value?.trim().toUpperCase();
    return sigla ? `${data.value}|ESTADUAL|${sigla}` : null;
  }
  return `${data.value}|${abrangencia.value}`;
}

export function dataEstaDuplicada(dias: FormArray<GrupoDoDia>, grupo: GrupoDoDia): boolean {
  const chave = chaveDeDuplicidade(grupo);
  return (
    chave !== null && dias.controls.filter((dia) => chaveDeDuplicidade(dia) === chave).length > 1
  );
}

function datasNaoUteisSemDuplicidade(control: AbstractControl): ValidationErrors | null {
  const dias = (control as FormArray<GrupoDoDia>).controls;
  const chaves = dias.map(chaveDeDuplicidade).filter((chave) => chave !== null);
  return new Set(chaves).size < chaves.length ? { dataDuplicada: true } : null;
}

function diaExistente(controle: AbstractControl): ValidationErrors | null {
  const valor = controle.value as string;
  return valor && diaDoCalendario(valor) === null ? { dataInvalida: true } : null;
}

function controlesDaCobertura(): Pick<CalendarioForm, 'inicioDaCobertura' | 'fimDaCobertura'> {
  return {
    inicioDaCobertura: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, diaExistente],
    }),
    fimDaCobertura: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, diaExistente, fimOrdenado],
    }),
  };
}

function controlesDoCalendario(): CalendarioForm {
  return {
    versaoDoCalendario: new FormControl('', {
      nonNullable: true,
      validators: [textoNormalizado(VERSAO_DATASET_MAXIMO)],
    }),
    ...controlesDaCobertura(),
    diasNaoUteis: new FormArray<GrupoDoDia>([], { validators: [datasNaoUteisSemDuplicidade] }),
  };
}

export function criarFormularioDeCalendario(): FormGroup<CalendarioForm> {
  const form = new FormGroup<CalendarioForm>(controlesDoCalendario(), {
    validators: [diasDentroDaCobertura],
  });
  form.controls.inicioDaCobertura.valueChanges.subscribe(() =>
    form.controls.fimDaCobertura.updateValueAndValidity(),
  );
  return form;
}

function fimOrdenado(controle: AbstractControl): ValidationErrors | null {
  const inicio = controle.parent?.get('inicioDaCobertura')?.value as string | undefined;
  const fim = controle.value as string;
  if (!inicio || diaDoCalendario(inicio) === null || diaDoCalendario(fim) === null) return null;
  return coberturaOrdenada({ inicio, fim }) ? null : { fimAnteriorAoInicio: true };
}

export function coberturaDoFormulario(
  form: FormGroup<CalendarioForm>,
): CoberturaDoCalendario | null {
  const cobertura = coberturaDe(form.getRawValue());
  return cobertura && coberturaValida(cobertura.inicio, cobertura.fim) ? cobertura : null;
}

function diasDentroDaCobertura(controle: AbstractControl): ValidationErrors | null {
  const form = controle as FormGroup<CalendarioForm>;
  const cobertura = coberturaDoFormulario(form);
  if (!cobertura) return null;
  return form.controls.diasNaoUteis.controls.some((dia) =>
    dataForaDaCobertura(cobertura, dia.controls.data.value),
  )
    ? { diaForaDaCobertura: true }
    : null;
}

export function restricoesDaData(
  form: FormGroup<CalendarioForm>,
  dia: GrupoDoDia,
): RestricoesDaData {
  const cobertura = coberturaDoFormulario(form);
  const data = dia.controls.data.value;
  return {
    duplicada: dataEstaDuplicada(form.controls.diasNaoUteis, dia),
    foraDaCobertura: dataForaDaCobertura(cobertura, data),
  };
}

export function erroDaCobertura(
  campo: 'inicioDaCobertura' | 'fimDaCobertura',
  controle: AbstractControl,
): string | null {
  if (!controle.touched && !controle.dirty) return null;
  if (controle.hasError('backend')) return mensagemDeErroDoControle(controle);
  if (controle.hasError('required'))
    return campo === 'inicioDaCobertura' ? PRIMEIRO_DIA_OBRIGATORIO : ULTIMO_DIA_OBRIGATORIO;
  if (controle.hasError('fimAnteriorAoInicio')) return FIM_ANTES_DO_INICIO;
  return controle.hasError('dataInvalida') ? DATA_INVALIDA : null;
}

export function controleDoCabecalho(
  form: FormGroup<CalendarioForm>,
  campoDoServidor: string,
): AbstractControl | null {
  const nome = controlNameFromBackendField<keyof CalendarioForm>(
    campoDoServidor,
    CAMPOS_DO_CABECALHO,
  );
  return nome ? form.controls[nome] : null;
}

export function comandoDeCriacaoDoCalendario(
  form: FormGroup<CalendarioForm>,
): CriarCalendarioDiasUteisCommand | null {
  const diasNaoUteis = form.controls.diasNaoUteis.controls.map(comandoDoDiaNaoUtil);
  const completos = diasNaoUteis.filter((dia) => dia !== null);
  if (completos.length !== diasNaoUteis.length) return null;
  return {
    versaoDoCalendario: form.controls.versaoDoCalendario.value.trim(),
    inicioDaCobertura: form.controls.inicioDaCobertura.value,
    fimDaCobertura: form.controls.fimDaCobertura.value,
    diasNaoUteis: completos,
  };
}
