import { AbstractControl, FormControl, FormGroup, Validators } from '@angular/forms';
import {
  AbrangenciaCodigo,
  type DiaNaoUtilCommandItem,
  type DiaNaoUtilDto,
} from '@uniplus/shared-data/configuracao';
import { controlNameFromBackendField, mensagemDeErroDoControle } from '../../shared/formulario';
import { DIA_FORA_DA_COBERTURA } from './cobertura-do-calendario';
import {
  CODIGO_MUNICIPIO_PATTERN,
  DATA_DUPLICADA_MESSAGE,
  type DiaNaoUtilFormGroup,
  MUNICIPIO_OBRIGATORIO_MESSAGE,
  type MunicipioOpcao,
  PARA_SIGLA,
  snapshotMunicipalCoerente,
  textoNormalizado,
} from './calendario-dias-uteis.util';

export type GrupoDoDia = FormGroup<DiaNaoUtilFormGroup>;
export interface RestricoesDaData {
  readonly duplicada: boolean;
  readonly foraDaCobertura: boolean;
}
export const SEM_RESTRICOES_DA_DATA: RestricoesDaData = {
  duplicada: false,
  foraDaCobertura: false,
};

export type CampoDoDia = 'abrangencia' | 'uf' | 'codigoMunicipio' | 'data' | 'descricao';

export type ErrosDoDia = Readonly<Record<CampoDoDia, string | null>>;

const CAMPOS_DO_DIA: readonly CampoDoDia[] = [
  'abrangencia',
  'uf',
  'codigoMunicipio',
  'data',
  'descricao',
];

const REGRAS_DA_UF = [Validators.required, Validators.pattern(/^[A-Z]{2}$/)];

function controlesDoDia(): DiaNaoUtilFormGroup {
  return {
    abrangencia: new FormControl<AbrangenciaCodigo | null>(AbrangenciaCodigo.ESTADUAL, {
      validators: [Validators.required],
    }),
    codigoMunicipio: new FormControl(''),
    municipioNome: new FormControl(null),
    municipioUf: new FormControl(null),
    ...controlesDaData(),
  };
}

function controlesDaData(): Pick<DiaNaoUtilFormGroup, 'uf' | 'data' | 'descricao'> {
  return {
    uf: new FormControl(PARA_SIGLA, { validators: REGRAS_DA_UF }),
    data: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [textoNormalizado(200)],
    }),
  };
}

export function criarGrupoDeDiaNaoUtil(): GrupoDoDia {
  return new FormGroup<DiaNaoUtilFormGroup>(controlesDoDia(), {
    validators: [snapshotMunicipalCoerente],
  });
}

export function grupoDeDiaCopiado(dia: DiaNaoUtilDto): GrupoDoDia {
  const grupo = criarGrupoDeDiaNaoUtil();
  grupo.controls.abrangencia.setValue(dia.abrangencia.codigo);
  aplicarAbrangencia(grupo);
  grupo.controls.data.setValue(dia.data);
  grupo.controls.descricao.setValue(dia.descricao);
  if (dia.abrangencia.codigo === AbrangenciaCodigo.ESTADUAL) grupo.controls.uf.setValue(dia.uf);
  copiarMunicipio(grupo, dia);
  return grupo;
}

function copiarMunicipio(grupo: GrupoDoDia, dia: DiaNaoUtilDto): void {
  if (dia.abrangencia.codigo !== AbrangenciaCodigo.MUNICIPAL) return;
  if (!dia.municipioIbge || !dia.municipioNome || !dia.municipioUf) return;
  grupo.controls.uf.setValue(dia.municipioUf);
  gravarMunicipioEscolhido(grupo, {
    codigoIbge: dia.municipioIbge,
    nome: dia.municipioNome,
    uf: dia.municipioUf,
  });
}

/** Código, nome e UF andam juntos: sobrar um deles seria exibir um município que já não é o escolhido. */
export function limparSnapshotMunicipal(grupo: GrupoDoDia): void {
  grupo.controls.codigoMunicipio.reset('');
  grupo.controls.municipioNome.reset(null);
  grupo.controls.municipioUf.reset(null);
}

/**
 * Ajusta o que a abrangência exige. A UF da abrangência municipal é só o filtro da busca na Geo,
 * pois a API recusa `uf` fora da estadual; a UF do município vem no snapshot.
 */
export function aplicarAbrangencia(grupo: GrupoDoDia): void {
  const { abrangencia, codigoMunicipio, uf } = grupo.controls;
  const tipo = abrangencia.value;

  codigoMunicipio.clearValidators();
  uf.clearValidators();
  limparSnapshotMunicipal(grupo);

  configurarUf(grupo, tipo);
  configurarMunicipio(grupo, tipo);
  codigoMunicipio.updateValueAndValidity();
  uf.updateValueAndValidity();
}

function configurarUf(grupo: GrupoDoDia, tipo: AbrangenciaCodigo | null): void {
  const { uf } = grupo.controls;
  if (tipo === AbrangenciaCodigo.MUNICIPAL || tipo === AbrangenciaCodigo.ESTADUAL) {
    uf.setValue(PARA_SIGLA);
    uf.setValidators(REGRAS_DA_UF);
  } else {
    uf.reset('');
  }
}

function configurarMunicipio(grupo: GrupoDoDia, tipo: AbrangenciaCodigo | null): void {
  if (tipo === AbrangenciaCodigo.MUNICIPAL) {
    grupo.controls.codigoMunicipio.setValidators([
      Validators.required,
      Validators.pattern(CODIGO_MUNICIPIO_PATTERN),
    ]);
  }
}

/** Trocar o estado da busca invalida o município escolhido no estado anterior. */
export function reiniciarBuscaDoMunicipio(grupo: GrupoDoDia): void {
  limparSnapshotMunicipal(grupo);
  grupo.controls.codigoMunicipio.updateValueAndValidity();
}

/** O único ponto que escreve o snapshot: nome e UF nunca vêm do que foi digitado. */
export function gravarMunicipioEscolhido(grupo: GrupoDoDia, opcao: MunicipioOpcao): void {
  grupo.controls.codigoMunicipio.setValue(opcao.codigoIbge);
  grupo.controls.municipioNome.setValue(opcao.nome);
  grupo.controls.municipioUf.setValue(opcao.uf);
  grupo.updateValueAndValidity();
}

/** O snapshot já gravado na linha, independente da lista de busca vigente. */
export function municipioSelecionadoDe(grupo: GrupoDoDia): MunicipioOpcao | null {
  const codigoIbge = grupo.controls.codigoMunicipio.value?.trim();
  const nome = grupo.controls.municipioNome.value?.trim();
  const uf = grupo.controls.municipioUf.value?.trim();
  return codigoIbge && nome && uf ? { codigoIbge, nome, uf } : null;
}

export function ufDaBuscaDe(grupo: GrupoDoDia): string {
  return grupo.controls.uf.value?.trim().toUpperCase() ?? '';
}

/** Os campos regionais que não se aplicam à abrangência vão nulos: a API recusa o excesso. */
export function comandoDoDiaNaoUtil(grupo: GrupoDoDia): DiaNaoUtilCommandItem | null {
  const { abrangencia, data, descricao } = grupo.controls;
  const tipoDaAbrangencia = abrangencia.value;
  if (tipoDaAbrangencia === null) return null;
  return {
    abrangencia: tipoDaAbrangencia,
    data: data.value,
    ...camposRegionaisDoDia(grupo, tipoDaAbrangencia),
    descricao: descricao.value.trim(),
  };
}

function camposRegionaisDoDia(grupo: GrupoDoDia, tipo: AbrangenciaCodigo) {
  const municipio = tipo === AbrangenciaCodigo.MUNICIPAL ? municipioSelecionadoDe(grupo) : null;
  return {
    uf: tipo === AbrangenciaCodigo.ESTADUAL ? grupo.controls.uf.value || null : null,
    municipioIbge: municipio?.codigoIbge ?? null,
    municipioNome: municipio?.nome ?? null,
    municipioUf: municipio?.uf ?? null,
  };
}

function erroDoCampoDoDia(
  grupo: GrupoDoDia,
  campo: CampoDoDia,
  restricoes: RestricoesDaData,
): string | null {
  const controle = grupo.controls[campo];
  if (!controle.touched && !controle.dirty) return null;
  if (campo === 'data' && restricoes.duplicada) return DATA_DUPLICADA_MESSAGE;
  if (campo === 'data' && restricoes.foraDaCobertura) return DIA_FORA_DA_COBERTURA;
  // Nome e UF não têm campo próprio; a escolha do município resolve o snapshot incompleto.
  if (campo === 'codigoMunicipio' && grupo.errors?.['snapshotMunicipal']) {
    return MUNICIPIO_OBRIGATORIO_MESSAGE;
  }
  return mensagemDeErroDoControle(controle);
}

export function errosDoDia(grupo: GrupoDoDia, restricoes: RestricoesDaData): ErrosDoDia {
  const erros = {} as Record<CampoDoDia, string | null>;
  for (const campo of CAMPOS_DO_DIA) {
    erros[campo] = erroDoCampoDoDia(grupo, campo, restricoes);
  }
  return erros;
}

/** O campo do formulário que o servidor aponta com cada nome de campo do comando. */
const CONTROLE_DO_CAMPO_NO_SERVIDOR: Readonly<Record<string, CampoDoDia>> = {
  abrangencia: 'abrangencia',
  uf: 'uf',
  data: 'data',
  descricao: 'descricao',
  municipioIbge: 'codigoMunicipio',
  municipioNome: 'codigoMunicipio',
  municipioUf: 'codigoMunicipio',
};

const CAMPOS_DO_SERVIDOR: ReadonlySet<string> = new Set(Object.keys(CONTROLE_DO_CAMPO_NO_SERVIDOR));

/** A posição do dia no comando de criação (`diasNaoUteis[2].data` aponta o terceiro). */
export function indiceDoDiaNoServidor(field: string): number | null {
  const indice = /\[(\d+)\]/u.exec(field)?.[1];
  return indice === undefined ? null : Number(indice);
}

/** Se o campo está na tela: a UF só nas abrangências estadual e municipal, o município só na municipal. */
export function campoDoDiaVisivel(grupo: GrupoDoDia, campo: CampoDoDia): boolean {
  const tipo = grupo.controls.abrangencia.value;
  if (campo === 'uf') {
    return tipo === AbrangenciaCodigo.ESTADUAL || tipo === AbrangenciaCodigo.MUNICIPAL;
  }
  return campo !== 'codigoMunicipio' || tipo === AbrangenciaCodigo.MUNICIPAL;
}

/**
 * O controle do dia que o campo do servidor aponta, ou `null` quando a tela não tem esse campo ou
 * não o mostra na abrangência escolhida.
 */
export function controleDoDiaNoServidor(grupo: GrupoDoDia, campo: string): AbstractControl | null {
  const nome = controlNameFromBackendField<string>(campo, CAMPOS_DO_SERVIDOR);
  const campoDoDia = nome === null ? null : CONTROLE_DO_CAMPO_NO_SERVIDOR[nome];
  return campoDoDia && campoDoDiaVisivel(grupo, campoDoDia) ? grupo.controls[campoDoDia] : null;
}
