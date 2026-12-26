import { chaveDaExigencia, type DocumentoAvaliado } from './documentos-avaliados';
import type { DocumentoNaTela, ExigenciaPedida } from './regras-de-documentos';
import { formatosDaExigencia } from './envio-de-documentos';
import type { GrupoApresentado } from './formulario-do-candidato.model';

/** Um integrante de quem a avaliação pede o documento que se repete, e como pede. */
export interface IntegranteDoItem {
  readonly titulo: string | null;
  readonly ocorrenciaId: string | null;
  readonly exigido: boolean;
  readonly atendido: boolean;
  readonly rotuloDaSituacao: string;
  readonly varianteDaSituacao: DocumentoAvaliado['situacao']['variante'];
  readonly acoes: DocumentoAvaliado['acoes'];
}

function situacaoDosIntegrantes(
  integrantes: readonly IntegranteDoItem[],
): Pick<DocumentoNaTela, 'exigido' | 'semDecisao' | 'situacao'> & { readonly unica: boolean } {
  const unica = new Set(integrantes.map((i) => (i.exigido ? '' : i.rotuloDaSituacao))).size === 1;
  return {
    situacao: situacaoNaEtiqueta(integrantes, !unica && !semSaberQuais(integrantes)),
    ...decisaoDosIntegrantes(integrantes),
    unica,
  };
}

function decisaoDosIntegrantes(
  integrantes: readonly IntegranteDoItem[],
): Pick<DocumentoNaTela, 'exigido' | 'semDecisao'> {
  return {
    exigido: integrantes.some((i) => i.exigido),
    semDecisao: integrantes.some((i) => !i.exigido),
  };
}

/**
 * O integrante que dá o texto e a cor da etiqueta: entre os que ainda têm o que enviar, o que está em alerta.
 * Sem pedido de ninguém, não há.
 */
function emDestaque(integrantes: readonly IntegranteDoItem[]): IntegranteDoItem | undefined {
  const pedidos = integrantes.filter((i) => i.exigido);
  const pendentes = pedidos.filter((i) => !i.atendido);
  const emAlerta = (i: IntegranteDoItem) => Number(i.varianteDaSituacao === 'warning');
  return [...(pendentes.length > 0 ? pendentes : pedidos)].sort(
    (a, b) => emAlerta(b) - emAlerta(a) || a.rotuloDaSituacao.localeCompare(b.rotuloDaSituacao),
  )[0];
}

/**
 * A situação de quem o documento é pedido: a dos demais está no título do cartão. Sem pedido de
 * ninguém, é a de todos, a menos que o título já diga cada uma.
 */
function situacaoNaEtiqueta(
  integrantes: readonly IntegranteDoItem[],
  tituloDizCadaSituacao: boolean,
): string | null {
  const destaque = emDestaque(integrantes);
  if (destaque) return destaque.rotuloDaSituacao;
  return tituloDizCadaSituacao ? null : rotulosDistintos(integrantes);
}

function rotulosDistintos(integrantes: readonly IntegranteDoItem[]): string {
  const rotulos = integrantes.map((i) => i.rotuloDaSituacao);
  return [...new Set(rotulos)].sort().join(' / ');
}

/** Enquanto os integrantes não são conhecidos, o título não diz de quem é nem a situação de cada um. */
function semSaberQuais(integrantes: readonly IntegranteDoItem[]): boolean {
  return integrantes.some((i) => i.ocorrenciaId === null || i.titulo === null);
}

export function documentoJuntado(
  chave: string,
  documento: DocumentoAvaliado,
  grupo: GrupoApresentado | undefined,
  integrantes: readonly IntegranteDoItem[],
): DocumentoNaTela {
  const { unica, ...situacao } = situacaoDosIntegrantes(integrantes);
  const rotulo = `${documento.nome} — ${deQuem(integrantes, unica, grupo)}`;
  const exigidas = exigidasDosIntegrantes(documento, integrantes);
  const juntos = { ...situacao, ...etiquetaDosIntegrantes(integrantes), chave, exigidas };
  return { ...paraALista(documento, rotulo), ...juntos, juntado: true };
}

/** Pedido de mais de uma pessoa, a situação é de cada uma. */
function etiquetaDosIntegrantes(
  integrantes: readonly IntegranteDoItem[],
): Pick<DocumentoNaTela, 'varianteDaSituacao' | 'situacaoPorPessoa'> {
  return {
    varianteDaSituacao: (emDestaque(integrantes) ?? integrantes[0]).varianteDaSituacao,
    situacaoPorPessoa: integrantes.filter((i) => i.exigido).length > 1,
  };
}

function exigidasDosIntegrantes(
  documento: DocumentoAvaliado,
  integrantes: readonly IntegranteDoItem[],
): ExigenciaPedida[] {
  return integrantes.filter((i) => i.exigido).map((i) => exigidaDoIntegrante(documento, i));
}

function exigidaDoIntegrante(
  documento: DocumentoAvaliado,
  { ocorrenciaId, titulo, acoes }: IntegranteDoItem,
): ExigenciaPedida {
  return {
    chave: chaveDaExigencia({ exigenciaId: documento.exigenciaId, ocorrenciaId }),
    exigenciaId: documento.exigenciaId,
    tipoDocumentoCodigo: documento.tipoDocumentoCodigo,
    exigenciaDeEnvioId: documento.exigenciaDeEnvioId ?? null,
    ocorrenciaId,
    enviavel: ocorrenciaId !== null,
    acoes,
    texto: titulo === null ? documento.nome : `${documento.nome} — ${titulo}`,
  };
}

/** "de cada integrante (familiares)", para quando não se sabe quais integrantes há. */
export function deCadaIntegrante(grupo: GrupoApresentado | undefined): string {
  const doGrupo = grupo ? ` (${grupo.rotulo.toLocaleLowerCase('pt-BR')})` : '';
  return `de cada integrante${doGrupo}`;
}

function titulosPorSituacao(
  integrantes: readonly IntegranteDoItem[],
): ReadonlyMap<string, readonly string[]> {
  const porSituacao = new Map<string, string[]>();
  for (const { titulo, exigido, rotuloDaSituacao } of integrantes) {
    const situacao = exigido ? '' : rotuloDaSituacao;
    porSituacao.set(situacao, [...(porSituacao.get(situacao) ?? []), titulo as string]);
  }
  return porSituacao;
}

/**
 * A quem o documento se aplica, pelos títulos dos integrantes: "de Você e do Integrante 1".
 * Quando a situação varia, cada uma diz os seus: "de Você; pode ser exigido do Integrante 1".
 * Sem saber quais integrantes há, vale para cada um.
 */
function deQuem(
  integrantes: readonly IntegranteDoItem[],
  situacaoUnica: boolean,
  grupo: GrupoApresentado | undefined,
): string {
  if (semSaberQuais(integrantes)) return deCadaIntegrante(grupo);
  const porSituacao = titulosPorSituacao(integrantes);
  return [...porSituacao.keys()]
    .sort((a, b) => Number(b === '') - Number(a === ''))
    .map((situacao) => {
      return `${prefixoDaSituacao(integrantes, situacao, situacaoUnica)}${comPreposicao(porSituacao.get(situacao) ?? [])}`;
    })
    .join('; ');
}

function prefixoDaSituacao(
  integrantes: readonly IntegranteDoItem[],
  situacao: string,
  unica: boolean,
): string {
  if (unica || situacao === '') return '';
  const rotulo = integrantes.find((i) => i.rotuloDaSituacao === situacao)?.rotuloDaSituacao ?? '';
  return `${rotulo} `;
}

/** O integrante sem nome é chamado pelo número, que pede o artigo: "do Integrante 1". */
const TITULO_PELO_NUMERO = /^Integrante \d+$/;

export function comPreposicao(titulos: readonly string[]): string {
  const comDe = titulos.map((t) => (TITULO_PELO_NUMERO.test(t) ? `do ${t}` : `de ${t}`));
  return comDe.length === 1 ? comDe[0] : `${comDe.slice(0, -1).join(', ')} e ${comDe.at(-1)}`;
}

function situacaoNaLista(
  documento: DocumentoAvaliado,
): Pick<DocumentoNaTela, 'exigido' | 'semDecisao' | 'situacao' | 'varianteDaSituacao'> {
  return {
    exigido: documento.exigido,
    semDecisao: !documento.exigido,
    situacao: documento.situacao.rotulo,
    varianteDaSituacao: documento.situacao.variante,
  };
}

function limitesDoDocumento(
  documento: DocumentoAvaliado,
): Pick<
  DocumentoNaTela,
  'formatos' | 'modelo' | 'formatosAceitos' | 'tamanhoMaximoBytes' | 'quantidadeMinima'
> {
  return {
    formatos: formatosDaExigencia(documento.formatosAceitos),
    modelo: documento.modelo,
    formatosAceitos: documento.formatosAceitos,
    tamanhoMaximoBytes: documento.tamanhoMaximoBytes,
    quantidadeMinima: documento.quantidadeMinima,
  };
}

export function paraALista(documento: DocumentoAvaliado, rotulo: string): DocumentoNaTela {
  const chave = chaveDaExigencia(documento);
  return {
    chave,
    juntado: false,
    rotulo,
    exigidas: exigidasDoDocumento(documento, rotulo),
    ...situacaoNaLista(documento),
    obrigatorio: documento.obrigatorio,
    ...limitesDoDocumento(documento),
  };
}

function exigidasDoDocumento(documento: DocumentoAvaliado, rotulo: string): ExigenciaPedida[] {
  if (!documento.exigido) return [];
  const exigencia: ExigenciaPedida = {
    chave: chaveDaExigencia(documento),
    exigenciaId: documento.exigenciaId,
    tipoDocumentoCodigo: documento.tipoDocumentoCodigo,
    ocorrenciaId: documento.ocorrenciaId,
    enviavel: ehEnviavel(documento),
    acoes: documento.acoes,
    exigenciaDeEnvioId: documento.exigenciaDeEnvioId ?? null,
    texto: rotulo,
  };
  return [exigencia];
}

function ehEnviavel(documento: DocumentoAvaliado): boolean {
  return (
    documento.ocorrenciaId !== null ||
    (documento.grupoCodigo === null && documento.grupoDoFormularioParaRepeticao === null)
  );
}
