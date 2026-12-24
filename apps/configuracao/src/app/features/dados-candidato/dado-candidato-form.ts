import {
  classificacaoEscolhida,
  hipoteseEscolhida,
} from '../../shared/protecao-do-catalogo/protecao-de-dados';
import {
  componenteEscolhido,
  escopoEscolhido,
  formatoEscolhido,
  controleDaQuantidade,
  fonteEscolhida,
  quantidadeEscolhida,
  tipoDoDadoEscolhido,
} from './codigos-do-dado';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import { Signal, WritableSignal, computed, effect, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators, type ValidatorFn } from '@angular/forms';
import type { HttpContext } from '@angular/common/http';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { DadosCandidatoApi, TipoDoDado } from '@uniplus/shared-data/configuracao';
import type { ItemDeVocabulario } from '@uniplus/shared-data/utils';
import { textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { mensagemDeErroDoCampoComFormato, obrigatorioNaoEmBranco } from '../../shared/formulario';
import { esvaziarSeForaDas } from '../../shared/protecao-do-catalogo';
import { Observable, map } from 'rxjs';
import {
  hipotesesDoDado,
  aceitoNoDerivado,
  tiposDoDadoDoDerivado,
  campoDaRecusa,
  classificacoesDoDominio,
  exigirSe,
  temFonteDeValores,
  temFormato,
} from './dado-candidato.regras';

export const LIMITE_DO_CODIGO_DO_DADO = 50;

/**
 * O que o administrador cria: um dado perguntado ao candidato, um derivado por regra, ou um agregado
 * que resume o que os membros de um grupo repetível responderam.
 */
export type TipoDeCriacao = 'DECLARADO' | 'DERIVADO' | 'AGREGADO';

export interface CriacaoForm {
  tipo: FormControl<TipoDeCriacao>;
  codigo: FormControl<string>;
  nome: FormControl<string>;
  descricao: FormControl<string>;
  componenteExibicao: FormControl<string>;
  dominio: FormControl<string>;
  dadoDeMembro: FormControl<string>;
  cardinalidade: FormControl<string>;
  fonteValores: FormControl<string>;
  formato: FormControl<string>;
  escopo: FormControl<string>;
  pontoResolucao: FormControl<string>;
  classificacaoProtecao: FormControl<string>;
  finalidadeTratamento: FormControl<string>;
  hipoteseLegal: FormControl<string>;
}

export type CampoDaCriacao = Exclude<keyof CriacaoForm, 'tipo'>;
export type ValoresDaCriacao = ReturnType<FormGroup<CriacaoForm>['getRawValue']>;

/** Limites de tamanho dos campos (Domain `DadoCandidato`, uniplus-api). */
export const LIMITES_DO_DADO = {
  nome: 200,
  descricao: 1000,
  finalidadeTratamento: 500,
  codigoDoValor: 50,
  textoDoValor: 500,
} as const;

const MENSAGEM_DE_FORMATO = textoDoFormatoDoCodigo(LIMITE_DO_CODIGO_DO_DADO);

const CAMPOS_DA_CRIACAO: ReadonlySet<string> = new Set<CampoDaCriacao>([
  'codigo',
  'nome',
  'descricao',
  'componenteExibicao',
  'dominio',
  'dadoDeMembro',
  'cardinalidade',
  'fonteValores',
  'formato',
  'escopo',
  'pontoResolucao',
  'classificacaoProtecao',
  'finalidadeTratamento',
  'hipoteseLegal',
]);

export function criarFormularioDeDado(): FormGroup<CriacaoForm> {
  return new FormGroup<CriacaoForm>({
    tipo: new FormControl<TipoDeCriacao>('DECLARADO', { nonNullable: true }),
    ...controlesDeIdentificacao(),
    ...controlesDeDefinicao(),
    ...controlesDeProtecao(),
  });
}

const OBRIGATORIO = { nonNullable: true as const, validators: [Validators.required] };

const textoComLimite = (limite: number, ...validadores: ValidatorFn[]) =>
  new FormControl('', {
    nonNullable: true,
    validators: [...validadores, Validators.maxLength(limite)],
  });

function controlesDeIdentificacao() {
  return {
    codigo: textoComLimite(
      LIMITE_DO_CODIGO_DO_DADO,
      Validators.required,
      ...validadoresDoCodigo(LIMITE_DO_CODIGO_DO_DADO),
    ),
    nome: textoComLimite(LIMITES_DO_DADO.nome, Validators.required),
    descricao: textoComLimite(LIMITES_DO_DADO.descricao, obrigatorioNaoEmBranco),
    componenteExibicao: new FormControl('', { nonNullable: true }),
  };
}

function controlesDeDefinicao() {
  return {
    dominio: new FormControl('', OBRIGATORIO),
    dadoDeMembro: new FormControl('', { nonNullable: true }),
    cardinalidade: controleDaQuantidade(),
    fonteValores: new FormControl('', { nonNullable: true }),
    formato: new FormControl('', { nonNullable: true }),
    escopo: new FormControl('CANDIDATO', { nonNullable: true }),
    pontoResolucao: new FormControl('', OBRIGATORIO),
  };
}

function controlesDeProtecao() {
  return {
    classificacaoProtecao: new FormControl('', OBRIGATORIO),
    finalidadeTratamento: textoComLimite(LIMITES_DO_DADO.finalidadeTratamento, Validators.required),
    hipoteseLegal: new FormControl('', OBRIGATORIO),
  };
}

export function controleDoCampoDoServidor(field: string): CampoDaCriacao | null {
  const campo = campoDaRecusa(field);
  return CAMPOS_DA_CRIACAO.has(campo) ? (campo as CampoDaCriacao) : null;
}

/** A mensagem do campo: a do servidor ou a obrigatoriedade; no mais, a regra de tamanho ou formato violada. */
export function mensagemDoCampo(controle: FormControl<string>): string | null {
  return mensagemDeErroDoCampoComFormato(controle, MENSAGEM_DE_FORMATO);
}

/** Envia a criação do tipo escolhido; o agregado não manda tipo de dado nem escopo, que a API tira do dado de membro. */
export function criarNaApi(
  api: DadosCandidatoApi,
  v: ValoresDaCriacao,
  contexto: HttpContext,
): Observable<ApiResult<string>> {
  const identificacao = identificacaoDoDado(v);
  if (v.tipo === 'AGREGADO') {
    return api.criarAgregado({ ...identificacao, dadoDeMembro: v.dadoDeMembro }, contexto);
  }
  const comum = { ...identificacao, ...definicaoDoDado(v) };
  if (v.tipo === 'DERIVADO') return api.criarDerivado(comum, contexto);
  return api.criar({ ...comum, ...eixosDoDeclarado(v) }, contexto);
}

function definicaoDoDado(v: ValoresDaCriacao) {
  return { dominio: tipoDoDadoEscolhido(v.dominio), escopo: escopoEscolhido(v.escopo) };
}

function identificacaoDoDado(v: ValoresDaCriacao) {
  return {
    codigo: v.codigo,
    nome: v.nome.trim(),
    descricao: v.descricao.trim(),
    componenteExibicao: componenteEscolhido(v.componenteExibicao),
    pontoResolucao: v.pontoResolucao,
    classificacaoProtecao: classificacaoEscolhida(v.classificacaoProtecao),
    finalidadeTratamento: v.finalidadeTratamento.trim(),
    hipoteseLegal: hipoteseEscolhida(v.hipoteseLegal),
  };
}

function eixosDoDeclarado(v: ValoresDaCriacao) {
  return {
    cardinalidade: quantidadeEscolhida(v.cardinalidade),
    fonteValores: temFonteDeValores(v.dominio) ? fonteEscolhida(v.fonteValores) : null,
    formato: temFormato(v.dominio) ? formatoEscolhido(v.formato) : null,
  };
}

/** O que o formulário de criação deriva dos valores digitados: quais campos existem e que opções cabem. */
export interface DependenciasDaCriacao {
  readonly valores: Signal<ValoresDaCriacao>;
  readonly declarado: Signal<boolean>;
  readonly agregado: Signal<boolean>;
  readonly temFonte: Signal<boolean>;
  readonly temFormatoDeTexto: Signal<boolean>;
  readonly dominios: Signal<readonly TipoDoDado[]>;
  readonly classificacoes: Signal<ReturnType<typeof classificacoesDoDominio>>;
  readonly hipoteses: Signal<ReturnType<typeof hipotesesDoDado>>;
  readonly vocabularioDasHipoteses: WritableSignal<readonly ItemDeVocabulario[] | null>;
}

/**
 * Liga os campos que dependem uns dos outros. A escolha que deixou de estar entre as opções (o tipo
 * de dado depois de trocar para derivado, a classificação depois de trocar o tipo de dado, a hipótese
 * depois de trocar a classificação) se esvazia, e fonte, formato e dado de membro só são exigidos
 * onde existem. Chamar em contexto de injeção.
 */
export function ligarDependenciasDaCriacao(
  form: FormGroup<CriacaoForm>,
  tiposDoDado: Signal<readonly TipoDoDado[]>,
): DependenciasDaCriacao {
  const valores = valoresDaCriacao(form);
  const tipos = tiposDaCriacao(valores);
  const dependencias = {
    valores,
    ...tipos,
    ...opcoesDaCriacao(valores, tipos.declarado, tiposDoDado),
  };
  manterEscolhasCompativeis(form, dependencias);
  exigirCamposDoTipo(form, dependencias);
  return dependencias;
}

function valoresDaCriacao(form: FormGroup<CriacaoForm>): Signal<ValoresDaCriacao> {
  return toSignal(form.valueChanges.pipe(map(() => form.getRawValue())), {
    initialValue: form.getRawValue(),
  });
}

function tiposDaCriacao(valores: Signal<ValoresDaCriacao>) {
  return {
    declarado: computed(() => valores().tipo === 'DECLARADO'),
    agregado: computed(() => valores().tipo === 'AGREGADO'),
    temFonte: computed(() => temFonteDeValores(valores().dominio)),
    temFormatoDeTexto: computed(() => temFormato(valores().dominio)),
  };
}

function opcoesDaCriacao(
  valores: Signal<ValoresDaCriacao>,
  declarado: Signal<boolean>,
  tiposDoDado: Signal<readonly TipoDoDado[]>,
) {
  const vocabularioDasHipoteses = signal<readonly ItemDeVocabulario[] | null>(null);
  return {
    vocabularioDasHipoteses,
    dominios: computed(() => (declarado() ? tiposDoDado() : tiposDoDadoDoDerivado(tiposDoDado()))),
    classificacoes: computed(() => classificacoesDoDominio(valores().dominio)),
    hipoteses: computed(() =>
      hipotesesDoDado(valores().classificacaoProtecao, vocabularioDasHipoteses() ?? []),
    ),
  };
}

function manterEscolhasCompativeis(form: FormGroup<CriacaoForm>, dep: DependenciasDaCriacao): void {
  effect(() => {
    const [declarado, dominio, c, h] = [
      dep.declarado(),
      dep.valores().dominio,
      dep.classificacoes(),
      dep.hipoteses(),
    ];
    untracked(() => {
      esvaziarDominioIncompativel(form, declarado, dominio);
      esvaziarSeForaDas(form.controls.classificacaoProtecao, c);
      if (dep.vocabularioDasHipoteses() !== null) esvaziarSeForaDas(form.controls.hipoteseLegal, h);
    });
  });
}

function esvaziarDominioIncompativel(
  form: FormGroup<CriacaoForm>,
  declarado: boolean,
  dominio: string,
): void {
  if (!declarado && dominio !== '' && !aceitoNoDerivado(dominio))
    form.controls.dominio.setValue('');
}

/** Fonte e formato só são exigidos onde existem, e o agregado exige o dado de membro no lugar do tipo de dado. */
function exigirCamposDoTipo(form: FormGroup<CriacaoForm>, dep: DependenciasDaCriacao): void {
  effect(() => {
    const exigeFonte = dep.declarado() && dep.temFonte();
    const exigeFormato = dep.declarado() && dep.temFormatoDeTexto();
    const ehAgregado = dep.agregado();
    untracked(() => {
      exigirSe(form.controls.fonteValores, exigeFonte);
      exigirSe(form.controls.formato, exigeFormato);
      exigirSe(form.controls.dominio, !ehAgregado);
      exigirSe(form.controls.dadoDeMembro, ehAgregado);
    });
  });
}
