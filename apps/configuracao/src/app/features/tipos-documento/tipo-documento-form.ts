import { AbstractControl, FormControl, FormGroup, Validators } from '@angular/forms';
import {
  classificacaoEscolhida,
  hipoteseEscolhida,
} from '../../shared/protecao-do-catalogo/protecao-de-dados';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import {
  TipoDocumentoDto,
  type AtualizarTipoDocumentoCommand,
  type CriarTipoDocumentoCommand,
  FormatoDoTipoDeDocumentoCodigo,
} from '@uniplus/shared-data/configuracao';
import {
  BYTES_POR_MEGABYTE,
  mensagemDoLimiteDeDocumento,
  TAMANHO_MAXIMO_DE_DOCUMENTO_MB,
  textoDoFormatoDoCodigo,
} from '@uniplus/shared-utils';
import {
  controlNameFromBackendField,
  mensagemDeErroDoCampoComFormato,
  nullIfBlank,
  obrigatorioNaoEmBranco,
} from '../../shared/formulario';

export const LIMITE_DO_CODIGO_DO_TIPO_DE_DOCUMENTO = 50;

const ROTULOS_DOS_FORMATOS: Record<FormatoDoTipoDeDocumentoCodigo, string> = {
  PDF: 'Documento PDF',
  JPEG: 'Imagem JPEG',
  PNG: 'Imagem PNG',
  DOCX: 'Documento Word',
  ODT: 'Documento OpenDocument',
  XLSX: 'Planilha Excel',
  ODS: 'Planilha OpenDocument',
};
export const FORMATOS_ACEITOS_OPCOES = Object.values(FormatoDoTipoDeDocumentoCodigo).map((key) => ({
  key,
  label: ROTULOS_DOS_FORMATOS[key],
}));

type FormatoAceitoChave = FormatoDoTipoDeDocumentoCodigo;
type ControlesDosFormatos = Record<FormatoAceitoChave, FormControl<boolean>>;
type ValoresDosFormatos = Record<FormatoAceitoChave, boolean>;

export interface TipoDocumentoForm {
  codigo: FormControl<string>;
  categoria: FormControl<string>;
  nome: FormControl<string>;
  descricao: FormControl<string>;

  formatosAceitos: FormGroup<ControlesDosFormatos>;
  confirmarSubstituicaoDosFormatos: FormControl<boolean>;
  tamanhoMaximoMb: FormControl<number | null>;
  classificacaoProtecao: FormControl<string>;
  hipoteseLegal: FormControl<string>;
  finalidadeTratamento: FormControl<string>;
}

export type ValoresDoTipoDocumento = ReturnType<FormGroup<TipoDocumentoForm>['getRawValue']>;

/** Limites dos campos editáveis (Domain `TipoDocumento`, uniplus-api). */
const NOME_TAMANHO_MINIMO = 2;
export const NOME_TAMANHO_MAXIMO = 200;
export const DESCRICAO_TAMANHO_MAXIMO = 1000;
export const FINALIDADE_TAMANHO_MAXIMO = 500;
export const TAMANHO_MAXIMO_MB_MINIMO = 1 / BYTES_POR_MEGABYTE;

const MENSAGEM_DE_FORMATO = textoDoFormatoDoCodigo(LIMITE_DO_CODIGO_DO_TIPO_DE_DOCUMENTO);
const MENSAGEM_DO_TAMANHO_MINIMO = 'Informe um tamanho de pelo menos 1 byte.';

const CAMPOS: ReadonlySet<string> = new Set<keyof TipoDocumentoForm>([
  'codigo',
  'categoria',
  'nome',
  'descricao',

  'formatosAceitos',
  'tamanhoMaximoMb',
  'classificacaoProtecao',
  'hipoteseLegal',
  'finalidadeTratamento',
]);

export function criarFormularioDeTipoDocumento(): FormGroup<TipoDocumentoForm> {
  return new FormGroup<TipoDocumentoForm>({
    ...controlesDoDocumento(),
    formatosAceitos: controleDosFormatos(),
    confirmarSubstituicaoDosFormatos: caixa(),
    tamanhoMaximoMb: controleDoTamanho(),
    ...controlesDaProtecao(),
  });
}

const textoOpcional = (maximo: number): FormControl<string> =>
  new FormControl('', { nonNullable: true, validators: [Validators.maxLength(maximo)] });
const caixa = (): FormControl<boolean> => new FormControl(false, { nonNullable: true });

function controleDoCodigo(): FormControl<string> {
  return new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      ...validadoresDoCodigo(LIMITE_DO_CODIGO_DO_TIPO_DE_DOCUMENTO),
    ],
  });
}

function controleDoNome(): FormControl<string> {
  return new FormControl('', {
    nonNullable: true,
    validators: [
      obrigatorioNaoEmBranco,
      Validators.minLength(NOME_TAMANHO_MINIMO),
      Validators.maxLength(NOME_TAMANHO_MAXIMO),
    ],
  });
}

function controlesDoDocumento() {
  return {
    codigo: controleDoCodigo(),
    categoria: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    nome: controleDoNome(),
    descricao: textoOpcional(DESCRICAO_TAMANHO_MAXIMO),
  };
}

function controleDosFormatos(): FormGroup<ControlesDosFormatos> {
  const controles = Object.fromEntries(
    Object.values(FormatoDoTipoDeDocumentoCodigo).map((codigo) => [codigo, caixa()]),
  ) as ControlesDosFormatos;
  return new FormGroup(controles, {
    validators: (grupo) => (Object.values(grupo.value).some(Boolean) ? null : { required: true }),
  });
}

function controleDoTamanho(): FormControl<number | null> {
  return new FormControl<number | null>(null, {
    validators: [
      Validators.required,
      Validators.min(TAMANHO_MAXIMO_MB_MINIMO),
      Validators.max(TAMANHO_MAXIMO_DE_DOCUMENTO_MB),
    ],
  });
}

function controlesDaProtecao() {
  return {
    classificacaoProtecao: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    hipoteseLegal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    finalidadeTratamento: new FormControl('', {
      nonNullable: true,
      validators: [obrigatorioNaoEmBranco, Validators.maxLength(FINALIDADE_TAMANHO_MAXIMO)],
    }),
  };
}

export function valoresEmBrancoDoTipoDocumento(): ValoresDoTipoDocumento {
  return {
    codigo: '',
    categoria: '',
    nome: '',
    descricao: '',

    formatosAceitos: desserializarFormatosAceitos([]),
    confirmarSubstituicaoDosFormatos: false,
    tamanhoMaximoMb: null,
    classificacaoProtecao: '',
    hipoteseLegal: '',
    finalidadeTratamento: '',
  };
}

/** Leitura sem o tamanho (registro legado) abre o campo vazio, para a validação exigir o valor. */
function megabytesDe(bytes: number | null | undefined): number | null {
  return typeof bytes === 'number' && Number.isFinite(bytes) ? bytes / BYTES_POR_MEGABYTE : null;
}

export function valoresDoTipoDocumento(tipo: TipoDocumentoDto): ValoresDoTipoDocumento {
  return {
    codigo: tipo.codigo,
    categoria: tipo.categoria,
    nome: tipo.nome,
    descricao: tipo.descricao ?? '',

    formatosAceitos: desserializarFormatosAceitos(tipo.formatosAceitos ?? []),
    confirmarSubstituicaoDosFormatos: false,
    tamanhoMaximoMb: megabytesDe(tipo.tamanhoMaximoBytes),
    classificacaoProtecao: tipo.classificacaoProtecao.codigo,
    hipoteseLegal: tipo.hipoteseLegal.codigo,
    finalidadeTratamento: tipo.finalidadeTratamento,
  };
}

export function controleDoCampoDoServidor(field: string): keyof TipoDocumentoForm | null {
  if (field.toLowerCase() === 'tamanhomaximobytes') return 'tamanhoMaximoMb';
  return controlNameFromBackendField<keyof TipoDocumentoForm>(field, CAMPOS);
}

export function comandoDeCriacao(form: FormGroup<TipoDocumentoForm>): CriarTipoDocumentoCommand {
  const valor = form.getRawValue();
  return {
    codigo: valor.codigo,
    nome: valor.nome.trim(),
    categoria: valor.categoria.trim(),
    descricao: nullIfBlank(valor.descricao),
    formatosAceitos: serializarFormatosAceitos(valor.formatosAceitos),
    tamanhoMaximoBytes: Math.round((valor.tamanhoMaximoMb ?? 0) * BYTES_POR_MEGABYTE),

    classificacaoProtecao: classificacaoEscolhida(valor.classificacaoProtecao),
    hipoteseLegal: hipoteseEscolhida(valor.hipoteseLegal),
    finalidadeTratamento: valor.finalidadeTratamento.trim(),
  };
}

export function comandoDeAtualizacao(
  id: string,
  form: FormGroup<TipoDocumentoForm>,
): AtualizarTipoDocumentoCommand {
  return { id, ...comandoDeCriacao(form) };
}

export function serializarFormatosAceitos(valor: ValoresDosFormatos): FormatoAceitoChave[] {
  return FORMATOS_ACEITOS_OPCOES.filter(({ key }) => valor[key]).map(({ key }) => key);
}

export function formatosDesconhecidos(valor: readonly string[]): readonly string[] {
  const conhecidos = new Set<string>(Object.values(FormatoDoTipoDeDocumentoCodigo));
  return valor.filter((codigo) => !conhecidos.has(codigo));
}

export function desserializarFormatosAceitos(
  valor: readonly FormatoAceitoChave[],
): ValoresDosFormatos {
  const extensoes = new Set(valor);
  return {
    PDF: extensoes.has(FormatoDoTipoDeDocumentoCodigo.PDF),
    JPEG: extensoes.has(FormatoDoTipoDeDocumentoCodigo.JPEG),
    PNG: extensoes.has(FormatoDoTipoDeDocumentoCodigo.PNG),
    DOCX: extensoes.has(FormatoDoTipoDeDocumentoCodigo.DOCX),
    ODT: extensoes.has(FormatoDoTipoDeDocumentoCodigo.ODT),
    XLSX: extensoes.has(FormatoDoTipoDeDocumentoCodigo.XLSX),
    ODS: extensoes.has(FormatoDoTipoDeDocumentoCodigo.ODS),
  };
}

/** A mensagem do campo: a do servidor ou a obrigatoriedade; no mais, a regra violada. */
export function mensagemDoCampo(controle: AbstractControl): string | null {
  const exibe = controle.touched || controle.dirty;
  if (exibe && controle.errors?.['min'] && !controle.errors['backend']) {
    return MENSAGEM_DO_TAMANHO_MINIMO;
  }
  if (exibe && controle.errors?.['max'] && !controle.errors['backend']) {
    return mensagemDoLimiteDeDocumento(controle.errors['max'].actual);
  }
  return mensagemDeErroDoCampoComFormato(controle, 'Valor inválido.');
}

/** A mensagem do código, com a regra de formato do cadastro. */
export function mensagemDoCodigo(controle: FormControl<string>): string | null {
  return mensagemDeErroDoCampoComFormato(controle, MENSAGEM_DE_FORMATO);
}
