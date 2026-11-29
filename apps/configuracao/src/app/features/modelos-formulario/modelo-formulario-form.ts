import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import type { CriarModeloFormularioCommand } from '@uniplus/shared-data/configuracao';
import { conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { mensagemDeErroDoControle, obrigatorioNaoEmBranco } from '../../shared/formulario';
import { conteudoParaOModelo } from './conteudo-do-modelo';

export const LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO = 60;

export interface CriacaoForm {
  codigo: FormControl<string>;
  nome: FormControl<string>;
  descricao: FormControl<string>;
  serveAFaseDeInscricao: FormControl<boolean>;
  obrigatorio: FormControl<boolean>;
  tipoProcessoCodigo: FormControl<string>;
}

export type CampoDaCriacao = keyof CriacaoForm;
export type CampoDeTextoDaCriacao = Exclude<
  CampoDaCriacao,
  'serveAFaseDeInscricao' | 'obrigatorio'
>;

const CAMPOS: readonly CampoDaCriacao[] = [
  'codigo',
  'nome',
  'descricao',
  'serveAFaseDeInscricao',
  'obrigatorio',
  'tipoProcessoCodigo',
];

function campoDeTexto(...validators: ValidatorFn[]): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators });
}

export function criarFormularioDeModelo(): FormGroup<CriacaoForm> {
  return new FormGroup<CriacaoForm>({
    codigo: campoDeTexto(
      Validators.required,
      ...validadoresDoCodigo(LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO),
    ),
    nome: campoDeTexto(obrigatorioNaoEmBranco, Validators.maxLength(200)),
    descricao: campoDeTexto(Validators.maxLength(1000)),
    serveAFaseDeInscricao: new FormControl(false, { nonNullable: true }),
    obrigatorio: new FormControl(false, { nonNullable: true }),
    tipoProcessoCodigo: campoDeTexto(...validadoresDoCodigo(80)),
  });
}

/** O comando de criação: o modelo nasce com o conteúdo inicial e é montado na edição. */
export function comandoDeCriacao(form: FormGroup<CriacaoForm>): CriarModeloFormularioCommand {
  const valores = form.getRawValue();
  return {
    codigo: valores.codigo,
    declaracao: declaracaoDaCriacao(valores),
    descritivo: descritivoDaCriacao(valores),
    conteudo: conteudoParaOModelo(conteudoInicial()),
  };
}

type ValoresDaCriacao = ReturnType<FormGroup<CriacaoForm>['getRawValue']>;

function declaracaoDaCriacao({ serveAFaseDeInscricao, obrigatorio }: ValoresDaCriacao) {
  return { serveAFaseDeInscricao, obrigatorio };
}

function descritivoDaCriacao(valores: ValoresDaCriacao) {
  return {
    nome: valores.nome.trim(),
    descricao: valores.descricao.trim() || null,
    tipoProcessoCodigo: valores.tipoProcessoCodigo || null,
  };
}

/** O campo do drawer a que a recusa se refere, pelo último segmento; nulo quando é do conteúdo. */
export function campoDaRecusa(campo: string): CampoDaCriacao | null {
  const ultimo = (campo.split('.').at(-1) ?? campo).replace(/^./u, (letra) =>
    letra.toLocaleLowerCase('pt-BR'),
  );
  const encontrado = CAMPOS.find((nome) => nome === ultimo);
  return encontrado !== undefined && !/conteudo/iu.test(campo) ? encontrado : null;
}

/** A mensagem do campo; o formato do código tem texto próprio. */
export function mensagemDoCampo(
  controle: FormControl<string | null>,
  limite = LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO,
): string | null {
  const mensagem = mensagemDeErroDoControle(controle);
  if (mensagem === null || controle.errors === null) return mensagem;
  if (controle.errors['backend'] || controle.errors['required']) return mensagem;
  return controle.errors['pattern'] ? textoDoFormatoDoCodigo(limite) : mensagem;
}
