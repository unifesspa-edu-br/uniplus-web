import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';
import type { DadoCandidatoComOperadores } from '@uniplus/shared-data/configuracao';
import { rotulosDeModalidade } from '@uniplus/shared-inscricao/formulario';
import { ROTULOS_DOS_PASSOS } from '../processo-seletivo.data';
import type { ExigenciasDoRascunho, FormatosAceitos } from '../processo-seletivo.models';
import {
  composicaoResumida,
  descreverPublico,
  publicoDaExigencia,
  repeticaoResumida,
  rotuloDaConsequencia,
} from '../passos/fase/resumo-da-exigencia';
import { comAlcanceDeTodasAsFases } from './exigencias/alcance-das-exigencias';
import {
  type ExigenciaLocalizada,
  exigenciasLocalizadasDaFase,
  gruposQueDecidem,
} from './exigencias/consulta-das-exigencias';
import {
  exigenciaDecideResultado,
  exigenciaSemNormaResolvida,
} from './exigencias/exigencias-documentais';
import {
  formularioDaExigencia,
  type FormularioDaExigencia,
} from './exigencias/formulario-da-exigencia';
import { dominiosDoGatilho, dadosParaGatilho, type DadoEscolhivel } from './gatilho-de-exigencia';

/** Como a leitura nomeia o que o rascunho guarda por código. */
export interface VocabularioDosDocumentos {
  readonly dadoPorCodigo: ReadonlyMap<string, DadoEscolhivel>;
  /** Como cada modalidade do processo aparece na frase do público: "código — nome". */
  readonly rotulosDasModalidades: ReadonlyMap<string, string>;
  readonly consequencias: readonly { readonly codigo: string; readonly rotulo: string }[];
  readonly nomeDoTipo: (tipoDocumentoId: string, nomeGuardado: string | undefined) => string;
}

/** Um documento exigido, já em prosa, como o formulário e a revisão o mostram. */
export interface DocumentoExigidoLido {
  readonly chave: string;
  readonly nome: string;
  readonly obrigatoriedade: 'Obrigatório' | 'Facultativo';
  readonly aplicaA: string;
  readonly consequencia: string;
  readonly arquivo: string;
  /** Vazio quando o documento é exigido por si, fora de grupo. */
  readonly composicao: string;
  readonly repeticao: string;
}

/** Os formatos e o tamanho que a exigência aceita, numa frase. */
export function descreverArquivo(
  formatosPermitidos: FormatosAceitos,
  tamanhoMaximoBytes: number | null,
): string {
  const formatos =
    formatosPermitidos.tipo === 'lista' && formatosPermitidos.itens.length > 0
      ? formatosPermitidos.itens.map(descreverFormato).join(', ')
      : 'qualquer formato';
  const tamanho =
    tamanhoMaximoBytes === null
      ? 'sem limite geral de tamanho declarado'
      : `até ${formatarTamanhoDeArquivo(tamanhoMaximoBytes)}`;
  return `${formatos}, ${tamanho}`;
}

function descreverFormato(item: { formato: string; tamanhoMaximoBytes: number | null }): string {
  return item.tamanhoMaximoBytes === null
    ? item.formato
    : `${item.formato} (até ${formatarTamanhoDeArquivo(item.tamanhoMaximoBytes)})`;
}

type DocumentoDaExigencia = ExigenciaLocalizada['documento'];

function publicoEmProsa(
  documento: DocumentoDaExigencia,
  { dadoPorCodigo, rotulosDasModalidades }: VocabularioDosDocumentos,
): string {
  const publico = publicoDaExigencia(documento, dadoPorCodigo, rotulosDasModalidades);
  return descreverPublico(publico, rotulosDasModalidades);
}

function resumoDoDocumento(
  documento: DocumentoDaExigencia,
  vocabulario: VocabularioDosDocumentos,
): Omit<DocumentoExigidoLido, 'chave' | 'composicao' | 'repeticao'> {
  const { consequenciaIndeferimento, obrigatorio } = documento;
  const { consequencias } = vocabulario;
  return {
    nome: vocabulario.nomeDoTipo(documento.tipoDocumentoId, documento.tipoDocumentoNome),
    obrigatoriedade: documento.obrigatorio ? 'Obrigatório' : 'Facultativo',
    aplicaA: publicoEmProsa(documento, vocabulario),
    consequencia: rotuloDaConsequencia(consequenciaIndeferimento, obrigatorio, consequencias),
    arquivo: descreverArquivo(documento.formatosPermitidos, documento.tamanhoMaximoBytes),
  };
}

function lerExigencia(
  { documento, grupo, repeticao }: ExigenciaLocalizada,
  indice: number,
  vocabulario: VocabularioDosDocumentos,
): DocumentoExigidoLido {
  return {
    ...resumoDoDocumento(documento, vocabulario),
    chave: `${indice}|${documento.tipoDocumentoId}`,
    composicao: composicaoResumida(grupo !== null && grupo.alternativas >= 2 ? grupo : null),
    repeticao: repeticaoResumida(repeticao?.grupo ?? null),
  };
}

/** Os documentos de um formulário e quantos da mesma fase ainda não têm formulário definido. */
export interface DocumentosDoFormulario {
  readonly documentos: readonly DocumentoExigidoLido[];
  /** Da fase, sem formulário escolhido ou com um que a fase não responde: não cabem em nenhum. */
  readonly semFormulario: number;
}

/** O formulário cujos documentos se lêem: o código, a fase que o responde e os que a fase responde. */
export interface FormularioNaFase {
  readonly faseCodigo: string;
  readonly codigo: string;
  readonly codigosDaFase: readonly string[];
  /** As fases que o cronograma tem agora, onde o documento de todas as fases se materializa. */
  readonly fasesVivas: readonly string[];
}

/**
 * Os documentos que o formulário pede na fase dele: os da fase cujo formulário
 * efetivo é este. A fase que inscrição e isenção dividem leva cada documento ao formulário que o
 * operador declarou; o que ainda não tem formulário definido é contado à parte, para a tela não
 * dizer que a fase não exige nada.
 */
export function documentosDoFormulario(
  exigencias: ExigenciasDoRascunho,
  formulario: FormularioNaFase,
  vocabulario: VocabularioDosDocumentos,
): DocumentosDoFormulario {
  const daFase = exigenciasComFormulario(exigencias, formulario);
  const doFormulario = daFase.filter((e) => ehDoFormulario(e.formulario, formulario.codigo));
  return {
    documentos: doFormulario.map(({ exigencia }, indice) =>
      lerExigencia(exigencia, indice, vocabulario),
    ),
    semFormulario: daFase.filter(({ formulario: efetivo }) => efetivo.situacao !== 'DEFINIDO')
      .length,
  };
}

function ehDoFormulario(efetivo: FormularioDaExigencia, codigo: string): boolean {
  return efetivo.situacao === 'DEFINIDO' && efetivo.codigo === codigo;
}

/**
 * As exigências da fase com o formulário efetivo de cada uma. O documento declarado para todas as
 * fases só existe na fase acrescentada depois quando é materializado, como na gravação.
 */
function exigenciasComFormulario(
  exigencias: ExigenciasDoRascunho,
  { faseCodigo, codigosDaFase, fasesVivas }: FormularioNaFase,
): readonly { exigencia: ExigenciaLocalizada; formulario: FormularioDaExigencia }[] {
  const materializadas = comAlcanceDeTodasAsFases(exigencias, fasesVivas);
  return exigenciasLocalizadasDaFase(materializadas, faseCodigo).map((exigencia) => ({
    exigencia,
    formulario: formularioDaExigencia(exigencia.documento.formularioCodigo, codigosDaFase),
  }));
}

/** O resumo dos documentos de uma fase, para a revisão. */
export interface DocumentosDaFase {
  readonly faseCodigo: string;
  readonly obrigatorios: number;
  readonly facultativos: number;
  /** Quantas decidem o resultado e, por isso, precisam de norma resolvida para publicar. */
  readonly comNormaExigida: number;
  /** Quantas exigências a publicação recusaria por falta de norma resolvida. */
  readonly semNorma: number;
}

/**
 * Os documentos exigidos por fase, só das fases que exigem algum, na ordem do cronograma.
 * A situação da base legal é a que a publicação confere: a exigência que decide o resultado
 * precisa de norma resolvida.
 */
export function documentosPorFase(
  exigencias: ExigenciasDoRascunho,
  faseCodigos: readonly string[],
): readonly DocumentosDaFase[] {
  const materializadas = comAlcanceDeTodasAsFases(exigencias, faseCodigos);
  const grupos = gruposQueDecidem(materializadas);
  return faseCodigos.flatMap((fase) => resumoDaFase(fase, materializadas, grupos));
}

/** O resumo da fase, ou nada quando ela não exige documento. */
function resumoDaFase(
  faseCodigo: string,
  materializadas: ExigenciasDoRascunho,
  grupos: ReturnType<typeof gruposQueDecidem>,
): readonly DocumentosDaFase[] {
  const documentos = exigenciasLocalizadasDaFase(materializadas, faseCodigo).map(
    ({ documento }) => documento,
  );
  // O grupo `OU` com consequência própria decide o resultado como uma exigência: entra na fase
  // dos documentos que reúne, nas duas contagens.
  const gruposDaFase = grupos.filter((grupo) => grupo.fases.includes(faseCodigo));
  return documentos.length === 0 ? [] : [contagemDaFase(faseCodigo, documentos, gruposDaFase)];
}

function contagemDaFase(
  faseCodigo: string,
  documentos: readonly DocumentoDaExigencia[],
  gruposDaFase: ReturnType<typeof gruposQueDecidem>,
): DocumentosDaFase {
  return {
    faseCodigo,
    obrigatorios: documentos.filter((documento) => documento.obrigatorio).length,
    facultativos: documentos.filter((documento) => !documento.obrigatorio).length,
    comNormaExigida: documentos.filter(exigenciaDecideResultado).length + gruposDaFase.length,
    semNorma:
      documentos.filter(exigenciaSemNormaResolvida).length +
      gruposDaFase.filter((grupo) => !grupo.normaResolvida).length,
  };
}

/**
 * O vocabulário com que se lê o público de uma exigência: todo dado que o gatilho sabe avaliar,
 * com os valores que o processo oferta (condições de atendimento e modalidades).
 */
export function dadosParaLerOGatilho(
  dados: readonly DadoCandidatoComOperadores[],
  condicoesDeAtendimento: readonly string[],
  modalidades: readonly string[],
  rotulosDasModalidades: ReadonlyMap<string, string>,
): ReadonlyMap<string, DadoEscolhivel> {
  const dominios = dominiosDoGatilho(dados, condicoesDeAtendimento, modalidades);
  const rotulos = rotulosDeModalidade(dados, rotulosDasModalidades);
  return new Map(dadosParaGatilho(dados, dominios, rotulos).map((dado) => [dado.codigo, dado]));
}

/** Posição do passo onde a lista de documentos é editada, derivada da ordem única dos passos. */
export const PASSO_CRONOGRAMA = ROTULOS_DOS_PASSOS.indexOf('Cronograma');
