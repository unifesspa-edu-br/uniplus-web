import {
  situacaoDoItem,
  type SituacaoDaExigida,
  type SituacaoDoItem,
} from './atendimento-das-exigencias';
import { type ExigidasPorChave, queRecebeOArquivo, soParaLeitura } from './documento-que-recebe';
import { QUANTIDADE_MINIMA_DE_ITENS } from './documentos-avaliados';
import {
  type ArquivoEnviado,
  campoDaExigencia,
  type SituacaoDaExigencia,
} from './envio-de-documentos';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import {
  type DocumentoNaTela,
  documentosDosItens,
  type ExigenciaPedida,
  exigenciasPedidas,
  type GrupoDeDocumentos,
  type ItemDeComprovacao,
} from './regras-de-documentos';

/** Um documento obrigatório que a pessoa ainda tem de enviar. */
export interface DocumentoQueFalta {
  /** O campo do cartão que recebe o arquivo. */
  readonly campo: string;
  /** O documento e a pessoa; na escolha entre documentos, as alternativas. */
  readonly rotulo: string;
}

export function textoDosDocumentosQueFaltam(quantidade: number): string {
  return quantidade === 1 ? 'Falta enviar 1 documento' : `Faltam enviar ${quantidade} documentos`;
}

export interface FontesDosDocumentosQueFaltam {
  readonly regras: readonly ItemDeComprovacao[];
  /** A situação de cada exigência, pela chave dela, como a avaliação a devolve. */
  readonly situacoes: Readonly<Partial<Record<string, SituacaoDaExigencia>>>;
  /** Os arquivos que seguem com o que a pessoa envia. */
  readonly arquivos: readonly ArquivoEnviado[];
  readonly permissao: PermissaoDeEdicao | null;
}

/** Quantos documentos obrigatórios já exigidos há e como estão. */
export interface ContagemDosObrigatorios {
  readonly total: number;
  readonly enviados: number;
  readonly faltam: number;
  readonly emVerificacao: number;
  /** Inclui o documento facultativo: ver `contarRecusados`. */
  readonly recusados: number;
}

type Contexto = FontesDosDocumentosQueFaltam & { readonly exigidas: ExigidasPorChave };

interface Falta {
  /** Onde o arquivo entra: um documento, ou as alternativas de uma escolha. */
  readonly alternativas: readonly DocumentoQueFalta[];
  /**
   * Na escolha que um só documento atende, os campos de cada documento: os que ainda faltam ou, na
   * escolha enviada, aqueles em que ele a cumpriu. Vazio quando um documento só não a atende.
   */
  readonly caminhos: readonly (readonly string[])[];
}

/** Um obrigatório já exigido, contado como a falta que seria, e como está. */
interface Obrigatorio extends Falta {
  readonly situacao: SituacaoDaExigida;
}

/**
 * Os documentos obrigatórios sem arquivo que impedem o envio (UNI-REQ-0028), contados como a API os
 * conta: fora de escolha, cada um; numa escolha, uma falta só, decidida pela escolha mais externa. Não é
 * falta o que só se lê, o que espera a verificação, o que uma resposta ainda decide nem a escolha que já
 * não se pode cumprir: na dúvida, a tela não barra.
 */
export function documentosQueFaltam(
  fontes: FontesDosDocumentosQueFaltam,
): readonly DocumentoQueFalta[] {
  const contexto = contextoDe(fontes);
  const faltas = unidadesPedidas(fontes.regras).flatMap((u) => faltasDaUnidade(u, contexto));
  return semRepetidas(faltas).map(({ alternativas }) => ({
    campo: alternativas[0].campo,
    rotulo: alternativas.map((a) => a.rotulo).join(' ou '),
  }));
}

/**
 * Entre os documentos obrigatórios já exigidos, quantos são, quantos foram enviados, quantos faltam
 * enviar e quantos esperam a verificação, contando como os que faltam: a escolha vale um, e o mesmo
 * arquivo, um. O total inclui o que não se pode enviar agora, como o que só se lê; o que uma resposta
 * ainda decide fica fora.
 *
 * @param recusadas As chaves dos documentos com arquivo recusado.
 */
export function contarObrigatorios(
  fontes: FontesDosDocumentosQueFaltam,
  recusadas: ReadonlySet<string>,
): ContagemDosObrigatorios {
  const distintos = obrigatoriosDistintos(contextoDe(fontes));
  const enviados = distintos.filter((o) => o.situacao !== 'PENDENTE');
  return {
    total: distintos.length,
    enviados: enviados.length,
    faltam: documentosQueFaltam(fontes).length,
    emVerificacao: enviados.filter((o) => o.situacao === 'EM_VERIFICACAO').length,
    recusados: contarRecusados(fontes, recusadas),
  };
}

/**
 * Os documentos, obrigatórios ou não, cujo arquivo recusado ainda pede outro. O que já está cumprido ou
 * em verificação, sozinho ou pela escolha mais externa, não conta.
 *
 * @param recusadas As chaves dos documentos com arquivo recusado.
 */
export function contarRecusados(
  fontes: FontesDosDocumentosQueFaltam,
  recusadas: ReadonlySet<string>,
): number {
  const contexto = contextoDe(fontes);
  const semEnvio = unidadesPedidas(fontes.regras).filter(
    (u) => !jaEnviada(situacaoDaUnidade(u, contexto)),
  );
  const chaves = exigenciasPedidas(semEnvio).map((e) => queRecebe(e, contexto.exigidas).chave);
  return new Set(chaves.filter((chave) => recusadas.has(chave))).size;
}

function contextoDe(fontes: FontesDosDocumentosQueFaltam): Contexto {
  const pedidas = exigenciasPedidas(fontes.regras);
  return { ...fontes, exigidas: new Map(pedidas.map((e) => [e.chave, e])) };
}

/** O que se pede de uma vez: cada documento fora de escolha e cada escolha mais externa, inteira. */
function unidadesPedidas(itens: readonly ItemDeComprovacao[]): readonly ItemDeComprovacao[] {
  return itens.flatMap((item) =>
    item.forma === 'DOCUMENTO' || item.forma === QUANTIDADE_MINIMA_DE_ITENS
      ? [item]
      : unidadesPedidas(item.itens),
  );
}

function situacaoDaUnidade(item: ItemDeComprovacao, contexto: Contexto): SituacaoDoItem {
  return situacaoDoItem(item, (e, d) => situacaoDaExigida(e, d, contexto));
}

function jaEnviada(situacao: SituacaoDoItem): situacao is 'CUMPRIDO' | 'EM_VERIFICACAO' {
  return situacao === 'CUMPRIDO' || situacao === 'EM_VERIFICACAO';
}

/** Cada obrigatório uma vez: do mesmo arquivo fica o último, e o pendente prevalece sobre o enviado. */
function obrigatoriosDistintos(contexto: Contexto): readonly Obrigatorio[] {
  const todos = unidadesPedidas(contexto.regras).flatMap((u) => obrigatoriosDaUnidade(u, contexto));
  return semRepetidas(todos.sort(enviadosPrimeiro));
}

function enviadosPrimeiro(a: Obrigatorio, b: Obrigatorio): number {
  return Number(a.situacao === 'PENDENTE') - Number(b.situacao === 'PENDENTE');
}

function obrigatoriosDaUnidade(
  item: ItemDeComprovacao,
  contexto: Contexto,
): readonly Obrigatorio[] {
  if (item.forma !== 'DOCUMENTO') return obrigatorioDaEscolha(item, contexto);
  const { documento } = item;
  if (!documento.obrigatorio) return [];
  return documento.exigidas.map((e) => ({
    alternativas: [ondeSeEnvia(queRecebe(e, contexto.exigidas))],
    caminhos: [],
    situacao: situacaoDaExigida(e, documento, contexto),
  }));
}

/** A escolha em que um obrigatório já é pedido e que nenhuma resposta ainda decide. */
function obrigatorioDaEscolha(
  escolha: GrupoDeDocumentos,
  contexto: Contexto,
): readonly Obrigatorio[] {
  const situacao = situacaoDaUnidade(escolha, contexto);
  if (situacao === 'SEM_DECISAO' || !temObrigatorioExigido(escolha)) return [];
  const enviada = jaEnviada(situacao);
  return [
    {
      alternativas: alternativasDaEscolha(escolha, contexto, enviada),
      caminhos: caminhosDeUmSo(escolha, contexto, enviada),
      situacao: enviada ? situacao : 'PENDENTE',
    },
  ];
}

function temObrigatorioExigido({ itens }: GrupoDeDocumentos): boolean {
  return documentosDosItens(itens).some((d) => d.obrigatorio && d.exigidas.length > 0);
}

/** Onde os arquivos estão, na escolha enviada; na pendente, onde a falta os pede ou, sem falta, todos. */
function alternativasDaEscolha(
  escolha: GrupoDeDocumentos,
  contexto: Contexto,
  enviada: boolean,
): readonly DocumentoQueFalta[] {
  const [falta] = enviada ? [] : faltaDaEscolha(escolha, contexto);
  if (falta) return falta.alternativas;
  const onde = documentosDosItens(escolha.itens).flatMap((documento) =>
    documento.exigidas
      .filter((e) => !enviada || situacaoDaExigida(e, documento, contexto) !== 'PENDENTE')
      .map((e) => ondeSeEnvia(queRecebe(e, contexto.exigidas))),
  );
  return [...new Map(onde.map((o) => [o.campo, o])).values()];
}

function faltasDaUnidade(item: ItemDeComprovacao, contexto: Contexto): readonly Falta[] {
  if (item.forma !== 'DOCUMENTO') return faltaDaEscolha(item, contexto);
  return pendentesDo(item.documento, contexto).map((d) => ({ alternativas: [d], caminhos: [] }));
}

function faltaDaEscolha(escolha: GrupoDeDocumentos, contexto: Contexto): readonly Falta[] {
  if (situacaoDaUnidade(escolha, contexto) !== 'PENDENTE') return [];
  const pendentes = documentosDosItens(escolha.itens).flatMap((d) => pendentesDo(d, contexto));
  const alternativas = [...new Map(pendentes.map((p) => [p.campo, p])).values()];
  if (alternativas.length === 0) return [];
  return [{ alternativas, caminhos: caminhosDeUmSo(escolha, contexto, false) }];
}

/** Os campos de que o documento precisa para cumprir a escolha ou, na enviada, em que a cumpriu. */
function camposDoDocumento(
  documento: DocumentoNaTela,
  contexto: Contexto,
  enviada: boolean,
): readonly string[] {
  const pendentes = documento.exigidas.filter(
    (e) => situacaoDaExigida(e, documento, contexto) === 'PENDENTE',
  );
  if (enviada && pendentes.length > 0) return [];
  const exigidas = enviada ? documento.exigidas : pendentes;
  return exigidas.map((e) => ondeSeEnvia(queRecebe(e, contexto.exigidas)).campo);
}

/** Ver `Falta.caminhos`. O documento de várias pessoas só cumpre a escolha com o arquivo de todas. */
function caminhosDeUmSo(
  escolha: GrupoDeDocumentos,
  contexto: Contexto,
  enviada: boolean,
): readonly (readonly string[])[] {
  if (!bastaUm(escolha)) return [];
  return documentosDosItens(escolha.itens)
    .map((documento) => camposDoDocumento(documento, contexto, enviada))
    .filter((campos) => campos.length > 0);
}

/** Se um só documento atende a escolha. */
function bastaUm(escolha: GrupoDeDocumentos): boolean {
  return escolha.minimo === 1 && escolha.itens.every((i) => i.forma === 'DOCUMENTO');
}

/** Onde enviar o arquivo de cada pessoa de quem o documento obrigatório ainda falta. */
function pendentesDo(documento: DocumentoNaTela, contexto: Contexto): DocumentoQueFalta[] {
  if (!documento.obrigatorio) return [];
  return documento.exigidas
    .filter((e) => situacaoDaExigida(e, documento, contexto) === 'PENDENTE')
    .filter((e) => temOndeEnviar(e, contexto.exigidas))
    .filter((e) => !soParaLeitura(e, contexto.exigidas, contexto.permissao))
    .map((e) => ondeSeEnvia(queRecebe(e, contexto.exigidas)));
}

/** O documento que usa o arquivo de outro ainda não pedido não tem, na tela, campo que o receba. */
function temOndeEnviar(exigida: ExigenciaPedida, exigidas: ExigidasPorChave): boolean {
  if (!exigida.exigenciaDeEnvioId) return exigida.enviavel;
  return queRecebeOArquivo(exigida, exigidas) !== undefined;
}

function ondeSeEnvia({ exigenciaId, ocorrenciaId, texto }: ExigenciaPedida): DocumentoQueFalta {
  return { campo: campoDaExigencia(exigenciaId, ocorrenciaId), rotulo: texto };
}

/** A exigência em que o arquivo entra: a que o empresta ou a própria. */
function queRecebe(exigida: ExigenciaPedida, exigidas: ExigidasPorChave): ExigenciaPedida {
  const outra = exigida.exigenciaDeEnvioId ? queRecebeOArquivo(exigida, exigidas) : undefined;
  return outra ?? exigida;
}

function situacaoDaExigida(
  exigida: ExigenciaPedida,
  documento: DocumentoNaTela,
  contexto: Contexto,
): SituacaoDaExigida {
  if (contexto.situacoes[exigida.chave]?.atendido) return 'CUMPRIDO';
  const { chave } = queRecebe(exigida, contexto.exigidas);
  // O envio sem confirmação não tem os bytes: não conta como enviado.
  const anexados = contexto.arquivos.filter((a) => a.chave === chave && a.situacao !== 'PENDENTE');
  const verificados = anexados.filter((a) => a.situacao === 'VERIFICADO');
  const minimo = documento.quantidadeMinima ?? 1;
  if (apresentacoesDe(verificados) >= minimo) return 'CUMPRIDO';
  return apresentacoesDe(anexados) >= minimo ? 'EM_VERIFICACAO' : 'PENDENTE';
}

/** A frente e o verso são uma apresentação só. */
function apresentacoesDe(arquivos: readonly ArquivoEnviado[]): number {
  return new Set(arquivos.map((a) => a.apresentacaoId)).size;
}

/**
 * Duas finalidades do mesmo arquivo dão uma falta só. A escolha de um só não se conta à parte quando
 * os documentos pedidos sozinhos já completam um dos documentos que ela oferece.
 */
function semRepetidas<T extends Falta>(faltas: readonly T[]): readonly T[] {
  const campos = (falta: Falta): string => falta.alternativas.map((a) => a.campo).join('|');
  const distintas = [...new Map(faltas.map((f) => [campos(f), f])).values()];
  const sozinhos = new Set(distintas.filter((f) => f.alternativas.length === 1).map(campos));
  return distintas.filter(
    (f) =>
      f.alternativas.length === 1 ||
      !f.caminhos.some((caminho) => caminho.every((campo) => sozinhos.has(campo))),
  );
}
