import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import { Signal, WritableSignal, computed, effect, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { map } from 'rxjs';
import type {
  CorrecaoDeValorDominioInput,
  DescritivoDoDadoInput,
  DadoCandidatoDto,
  ValorDominioInput,
  TipoDoDado,
  ItemDeVocabulario,
} from '@uniplus/shared-data/configuracao';
import { opcoesDoVocabulario } from '@uniplus/shared-data/configuracao';
import { componenteEscolhido, controleDaQuantidade } from './codigos-do-dado';
import { nullIfBlank, obrigatorioNaoEmBranco } from '../../shared/formulario';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import { esvaziarSeForaDas, protecaoMudou } from '../../shared/protecao-do-catalogo';
import { LIMITES_DO_DADO } from './dado-candidato-form';
import {
  hipotesesDoDado,
  tiposDoDadoDoDerivado,
  classificacoesDoDominio,
  eixosDoTipo,
  eixosEditaveis,
  exigirSe,
  protecaoDoDado,
  type DefinicaoEmEdicao,
  type NaturezaDoDado,
} from './dado-candidato.regras';

export type DescritivoForm = ReturnType<typeof criarFormularioDoDescritivo>;
export type DefinicaoForm = ReturnType<typeof criarFormularioDaDefinicao>;
export type CorrecaoForm = ReturnType<typeof criarFormularioDaCorrecao>;
export type NovoValorForm = ReturnType<typeof criarFormularioDoNovoValor>;

export function criarFormularioDoDescritivo() {
  return new FormGroup({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [obrigatorioNaoEmBranco, Validators.maxLength(LIMITES_DO_DADO.nome)],
    }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [obrigatorioNaoEmBranco, Validators.maxLength(LIMITES_DO_DADO.descricao)],
    }),
    componenteExibicao: new FormControl('', { nonNullable: true }),
  });
}

export function valoresDoDescritivo(dado: DadoCandidatoDto) {
  return {
    nome: dado.descritivo.nome,
    descricao: dado.descritivo.descricao,
    componenteExibicao: dado.descritivo.componenteExibicao?.codigo ?? '',
  };
}

/** A edição é integral: o componente vai sempre, e o vazio o limpa. */
export function comandoDoDescritivo(form: DescritivoForm): DescritivoDoDadoInput {
  const { nome, descricao, componenteExibicao } = form.getRawValue();
  return {
    nome: nome.trim(),
    descricao: descricao.trim(),
    componenteExibicao: componenteEscolhido(componenteExibicao),
  };
}

function controleDaFinalidade() {
  return new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(LIMITES_DO_DADO.finalidadeTratamento)],
  });
}

export function criarFormularioDaDefinicao() {
  const obrigatorio = { nonNullable: true as const, validators: [Validators.required] };
  return new FormGroup({
    dominio: new FormControl('', { nonNullable: true }),
    cardinalidade: controleDaQuantidade(),
    fonteValores: new FormControl('', { nonNullable: true }),
    formato: new FormControl('', { nonNullable: true }),
    escopo: new FormControl('CANDIDATO', { nonNullable: true }),
    pontoResolucao: new FormControl('', obrigatorio),
    classificacaoProtecao: new FormControl('', obrigatorio),
    finalidadeTratamento: controleDaFinalidade(),
    hipoteseLegal: new FormControl('', obrigatorio),
  });
}

export function valoresDaDefinicao(dado: DadoCandidatoDto): DefinicaoEmEdicao {
  const { definicao } = dado;
  return {
    ...protecaoDoDado(dado),
    dominio: definicao.dominio.codigo,
    cardinalidade: definicao.cardinalidade.codigo,
    fonteValores: definicao.valores.fonte?.codigo ?? '',
    formato: definicao.formato?.codigo ?? '',
    escopo: definicao.escopo.codigo,
    pontoResolucao: definicao.resolucao.pontoResolucao,
  };
}

/** Finalidade só com espaços não é finalidade: a API a recusaria depois de aparar. */
export function exigirTextoNaFinalidade(form: DefinicaoForm): void {
  const controle = form.controls.finalidadeTratamento;
  if (obrigatorioNaoEmBranco(controle) !== null) {
    controle.setErrors({ required: true });
    controle.markAsTouched();
  }
}

function controleDoTextoDoValor() {
  return new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(LIMITES_DO_DADO.textoDoValor)],
  });
}

export function criarFormularioDaCorrecao() {
  return new FormGroup({
    descricao: controleDoTextoDoValor(),
    orientacao: controleDoTextoDoValor(),
  });
}

export function criarFormularioDoNovoValor() {
  return new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, ...validadoresDoCodigo(LIMITES_DO_DADO.codigoDoValor)],
    }),
    descricao: controleDoTextoDoValor(),
    orientacao: controleDoTextoDoValor(),
  });
}

export function comandoDoNovoValor(form: NovoValorForm, ordem: number): ValorDominioInput {
  const { codigo, descricao, orientacao } = form.getRawValue();
  return {
    codigo,
    descricao: nullIfBlank(descricao),
    ordem,
    orientacao: nullIfBlank(orientacao),
  };
}

export function comandoDaCorrecao(form: CorrecaoForm): CorrecaoDeValorDominioInput {
  const { descricao, orientacao } = form.getRawValue();
  return { descricao: nullIfBlank(descricao), orientacao: nullIfBlank(orientacao) };
}

/** O que a definição deriva do que está digitada e do tipo do dado. */
export interface DependenciasDaDefinicao {
  readonly valores: Signal<DefinicaoEmEdicao>;
  readonly eixos: Signal<ReturnType<typeof eixosEditaveis>>;
  readonly dominios: Signal<readonly ItemDeVocabulario[]>;
  readonly classificacoes: Signal<ReturnType<typeof classificacoesDoDominio>>;
  readonly hipoteses: Signal<ReturnType<typeof hipotesesDoDado>>;
  readonly vocabularioDasHipoteses: WritableSignal<readonly ItemDeVocabulario[] | null>;
  readonly avisaNovaAprovacao: Signal<boolean>;
}

/**
 * Liga os campos da definição. A escolha que deixou de caber se esvazia, e fonte e formato só são
 * exigidos nos tipos que os têm. A proteção que veio do servidor fica como está ao abrir: só se
 * esvazia o que a pessoa tornou incompatível ao trocar o tipo de dado ou a classificação.
 * Chamar em contexto de injeção.
 */
export function ligarDependenciasDaDefinicao(
  form: DefinicaoForm,
  dado: Signal<DadoCandidatoDto | null>,
  tipo: Signal<NaturezaDoDado>,
  tiposDoDado: Signal<readonly TipoDoDado[]>,
): DependenciasDaDefinicao {
  const valores = valoresDoFormulario(form);
  const resultado = {
    valores,
    ...derivadosDosValores(valores, tipo),
    ...derivadosDoDado(valores, dado, tipo, tiposDoDado),
  };
  ajustarOsCamposAoQueMudou(form, dado, tipo, resultado);
  return resultado;
}

function derivadosDosValores(valores: Signal<DefinicaoEmEdicao>, tipo: Signal<NaturezaDoDado>) {
  const vocabularioDasHipoteses = signal<readonly ItemDeVocabulario[] | null>(null);
  return {
    vocabularioDasHipoteses,
    eixos: computed(() => eixosEditaveis(tipo(), valores().dominio)),
    classificacoes: computed(() => classificacoesDoDominio(valores().dominio)),
    hipoteses: computed(() =>
      hipotesesDoDado(valores().classificacaoProtecao, vocabularioDasHipoteses() ?? []),
    ),
  };
}

function derivadosDoDado(
  valores: Signal<DefinicaoEmEdicao>,
  dado: Signal<DadoCandidatoDto | null>,
  tipo: Signal<NaturezaDoDado>,
  tiposDoDado: Signal<readonly TipoDoDado[]>,
) {
  return {
    dominios: opcoesDeDominio(dado, tipo, tiposDoDado),
    avisaNovaAprovacao: computed(() => exigeNovaAprovacao(dado(), valores())),
  };
}

function opcoesDeDominio(
  dado: Signal<DadoCandidatoDto | null>,
  tipo: Signal<NaturezaDoDado>,
  tipos: Signal<readonly TipoDoDado[]>,
): Signal<readonly ItemDeVocabulario[]> {
  return computed(() => {
    const oferecidos = tipo() === 'DECLARADO' ? tipos() : tiposDoDadoDoDerivado(tipos());
    const atual = dado()?.definicao.dominio;
    return opcoesDoVocabulario(oferecidos, atual ? [atual] : []);
  });
}

function valoresDoFormulario(form: DefinicaoForm): Signal<DefinicaoEmEdicao> {
  return toSignal(form.valueChanges.pipe(map(() => form.getRawValue())), {
    initialValue: form.getRawValue(),
  });
}

function exigeNovaAprovacao(atual: DadoCandidatoDto | null, digitado: DefinicaoEmEdicao): boolean {
  return (
    atual !== null &&
    atual.definicao.protecao.aprovacao.situacao.codigo !== SituacaoDaAprovacaoCodigo.PENDENTE &&
    protecaoMudou(valoresDaDefinicao(atual), digitado)
  );
}

type Derivados = Pick<
  DependenciasDaDefinicao,
  'eixos' | 'classificacoes' | 'hipoteses' | 'vocabularioDasHipoteses'
>;

/** Lê os derivados dentro do efeito, para que ele acompanhe cada um. */
function lerDerivados(derivados: Derivados, tipo: Signal<NaturezaDoDado>) {
  return {
    hipoteses: derivados.vocabularioDasHipoteses() ? derivados.hipoteses() : null,
    classificacoes: derivados.classificacoes(),
    eixos: derivados.eixos(),
    doTipo: eixosDoTipo(tipo()),
  };
}

function ajustarOsCamposAoQueMudou(
  form: DefinicaoForm,
  dado: Signal<DadoCandidatoDto | null>,
  tipo: Signal<NaturezaDoDado>,
  derivados: Derivados,
): void {
  effect(() => {
    const lido = lerDerivados(derivados, tipo);
    untracked(() => {
      esvaziarProtecaoIncompativel(form, dado(), lido.classificacoes, lido.hipoteses);
      exigirOsEixosDoTipo(form, lido.eixos, lido.doTipo);
    });
  });
}

/** Eixo que o tipo do dado não edita guarda o valor do servidor: nem se exige, nem se esvazia. */
function exigirOsEixosDoTipo(
  form: DefinicaoForm,
  exigidos: ReturnType<typeof eixosEditaveis>,
  doTipo: ReturnType<typeof eixosDoTipo>,
): void {
  exigirSe(form.controls.dominio, exigidos.dominio, doTipo.dominio);
  exigirSe(form.controls.fonteValores, exigidos.fonteValores, doTipo.fonteValores);
  exigirSe(form.controls.formato, exigidos.formato, doTipo.formato);
}

/** O que a pessoa mexeu em relação ao servidor; sem dado carregado, tudo conta como mexido. */
function mexidoDesdeOServidor(form: DefinicaoForm, servidor: DadoCandidatoDto | null) {
  const original = servidor === null ? null : valoresDaDefinicao(servidor);
  const mexido = (campo: keyof DefinicaoEmEdicao): boolean =>
    original === null || form.controls[campo].value !== original[campo];
  return {
    dominio: mexido('dominio'),
    classificacao: mexido('classificacaoProtecao'),
    hipotese: mexido('hipoteseLegal'),
  };
}

function esvaziarProtecaoIncompativel(
  form: DefinicaoForm,
  servidor: DadoCandidatoDto | null,
  classificacoes: ReturnType<typeof classificacoesDoDominio>,
  hipoteses: ReturnType<typeof hipotesesDoDado> | null,
): void {
  const mexido = mexidoDesdeOServidor(form, servidor);
  if (mexido.dominio || mexido.classificacao) {
    esvaziarSeForaDas(form.controls.classificacaoProtecao, classificacoes);
  }
  if (hipoteses !== null && (mexido.classificacao || mexido.hipotese)) {
    esvaziarSeForaDas(form.controls.hipoteseLegal, hipoteses);
  }
}
