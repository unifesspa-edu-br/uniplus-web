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
import { soDeDocumentos } from './textos-das-regras-de-documentos';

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
  /** As regras do que se conta: as do formulário todo ou as de uma pessoa. */
  readonly regras: readonly ItemDeComprovacao[];
  /**
   * As exigências de todo o formulário, na ordem em que a tela as mostra, ainda que se conte uma
   * pessoa só: o documento dela pode usar o arquivo de outro que está fora do grupo.
   */
  readonly exigidas: ExigidasPorChave;
  /** A situação de cada exigência, pela chave dela, quando conhecida. */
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
  /** Os documentos, obrigatórios ou não, cujo arquivo recusado ainda pede outro. */
  readonly recusados: number;
}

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
 * não se pode cumprir: na dúvida, a tela não barra. Saem na ordem dos cartões que recebem os arquivos.
 */
export function documentosQueFaltam(
  fontes: FontesDosDocumentosQueFaltam,
): readonly DocumentoQueFalta[] {
  const faltas = unidadesPedidas(fontes.regras).flatMap((u) => faltasDaUnidade(u, fontes));
  const cartoes = [...fontes.exigidas.values()].map((e) => ondeSeEnvia(e).campo);
  return semRepetidas(faltas, () => 0)
    .map(({ alternativas }) => ({
      campo: alternativas[0].campo,
      rotulo: alternativas.map((a) => a.rotulo).join(' ou '),
    }))
    .sort((a, b) => cartoes.indexOf(a.campo) - cartoes.indexOf(b.campo));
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
  const distintos = obrigatoriosDistintos(fontes);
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
function contarRecusados(
  fontes: FontesDosDocumentosQueFaltam,
  recusadas: ReadonlySet<string>,
): number {
  const semEnvio = unidadesPedidas(fontes.regras).filter(
    (u) => !jaEnviada(situacaoDaUnidade(u, fontes)),
  );
  const chaves = exigenciasPedidas(semEnvio).map((e) => queRecebe(e, fontes.exigidas).chave);
  return new Set(chaves.filter((chave) => recusadas.has(chave))).size;
}

/** O que se pede de uma vez: cada documento fora de escolha e cada escolha mais externa, inteira. */
function unidadesPedidas(itens: readonly ItemDeComprovacao[]): readonly ItemDeComprovacao[] {
  return itens.flatMap((item) =>
    item.forma === 'DOCUMENTO' || item.forma === QUANTIDADE_MINIMA_DE_ITENS
      ? [item]
      : unidadesPedidas(item.itens),
  );
}

function situacaoDaUnidade(
  item: ItemDeComprovacao,
  fontes: FontesDosDocumentosQueFaltam,
): SituacaoDoItem {
  return situacaoDoItem(item, (e, d) => situacaoDaExigida(e, d, fontes));
}

function jaEnviada(situacao: SituacaoDoItem): situacao is 'CUMPRIDO' | 'EM_VERIFICACAO' {
  return situacao === 'CUMPRIDO' || situacao === 'EM_VERIFICACAO';
}

/** Cada obrigatório uma vez: do mesmo arquivo fica o último, que é o que mais falta para cumprir. */
function obrigatoriosDistintos(fontes: FontesDosDocumentosQueFaltam): readonly Obrigatorio[] {
  const todos = unidadesPedidas(fontes.regras).flatMap((u) => obrigatoriosDaUnidade(u, fontes));
  return semRepetidas(
    todos.sort((a, b) => atraso(a) - atraso(b)),
    atraso,
  );
}

const DO_CUMPRIDO_AO_PENDENTE: readonly SituacaoDaExigida[] = [
  'CUMPRIDO',
  'EM_VERIFICACAO',
  'PENDENTE',
];

function atraso({ situacao }: Obrigatorio): number {
  return DO_CUMPRIDO_AO_PENDENTE.indexOf(situacao);
}

function obrigatoriosDaUnidade(
  item: ItemDeComprovacao,
  fontes: FontesDosDocumentosQueFaltam,
): readonly Obrigatorio[] {
  if (item.forma !== 'DOCUMENTO') return obrigatorioDaEscolha(item, fontes);
  const { documento } = item;
  if (!documento.obrigatorio) return [];
  return documento.exigidas.map((e) => ({
    alternativas: [ondeSeEnvia(queRecebe(e, fontes.exigidas))],
    caminhos: [],
    situacao: situacaoDaExigida(e, documento, fontes),
  }));
}

/** A escolha em que um obrigatório já é pedido e que nenhuma resposta ainda decide. */
function obrigatorioDaEscolha(
  escolha: GrupoDeDocumentos,
  fontes: FontesDosDocumentosQueFaltam,
): readonly Obrigatorio[] {
  const situacao = situacaoDaUnidade(escolha, fontes);
  if (situacao === 'SEM_DECISAO' || !temObrigatorioExigido(escolha)) return [];
  const enviada = jaEnviada(situacao);
  return [
    {
      alternativas: alternativasDaEscolha(escolha, fontes, enviada),
      caminhos: caminhosDeUmSo(escolha, fontes, enviada),
      situacao: enviada ? situacao : 'PENDENTE',
    },
  ];
}

/** Se a escolha já pede algum documento obrigatório: sem isso, ela é facultativa. */
export function temObrigatorioExigido({ itens }: GrupoDeDocumentos): boolean {
  return documentosDosItens(itens).some((d) => d.obrigatorio && d.exigidas.length > 0);
}

/** Onde os arquivos estão, na escolha enviada; na pendente, onde a falta os pede ou, sem falta, todos. */
function alternativasDaEscolha(
  escolha: GrupoDeDocumentos,
  fontes: FontesDosDocumentosQueFaltam,
  enviada: boolean,
): readonly DocumentoQueFalta[] {
  const [falta] = enviada ? [] : faltaDaEscolha(escolha, fontes);
  if (falta) return falta.alternativas;
  const onde = documentosDosItens(escolha.itens).flatMap((documento) =>
    documento.exigidas
      .filter((e) => !enviada || situacaoDaExigida(e, documento, fontes) !== 'PENDENTE')
      .map((e) => ondeSeEnvia(queRecebe(e, fontes.exigidas))),
  );
  return [...new Map(onde.map((o) => [o.campo, o])).values()];
}

function faltasDaUnidade(
  item: ItemDeComprovacao,
  fontes: FontesDosDocumentosQueFaltam,
): readonly Falta[] {
  if (item.forma !== 'DOCUMENTO') return faltaDaEscolha(item, fontes);
  return pendentesDo(item.documento, fontes).map((d) => ({ alternativas: [d], caminhos: [] }));
}

function faltaDaEscolha(
  escolha: GrupoDeDocumentos,
  fontes: FontesDosDocumentosQueFaltam,
): readonly Falta[] {
  if (situacaoDaUnidade(escolha, fontes) !== 'PENDENTE') return [];
  const pendentes = documentosDosItens(escolha.itens).flatMap((d) => pendentesDo(d, fontes));
  const alternativas = [...new Map(pendentes.map((p) => [p.campo, p])).values()];
  if (alternativas.length === 0) return [];
  return [{ alternativas, caminhos: caminhosDeUmSo(escolha, fontes, false) }];
}

/** Os campos de que o documento precisa para cumprir a escolha ou, na enviada, em que a cumpriu. */
function camposDoDocumento(
  documento: DocumentoNaTela,
  fontes: FontesDosDocumentosQueFaltam,
  enviada: boolean,
): readonly string[] {
  const pendentes = documento.exigidas.filter(
    (e) => situacaoDaExigida(e, documento, fontes) === 'PENDENTE',
  );
  if (enviada && pendentes.length > 0) return [];
  const exigidas = enviada ? documento.exigidas : pendentes;
  return exigidas.map((e) => ondeSeEnvia(queRecebe(e, fontes.exigidas)).campo);
}

/** Ver `Falta.caminhos`. O documento de várias pessoas só cumpre a escolha com o arquivo de todas. */
function caminhosDeUmSo(
  escolha: GrupoDeDocumentos,
  fontes: FontesDosDocumentosQueFaltam,
  enviada: boolean,
): readonly (readonly string[])[] {
  if (!bastaUm(escolha)) return [];
  return documentosDosItens(escolha.itens)
    .map((documento) => camposDoDocumento(documento, fontes, enviada))
    .filter((campos) => campos.length > 0);
}

/** Se um só documento atende a escolha. */
function bastaUm(escolha: GrupoDeDocumentos): boolean {
  return escolha.minimo === 1 && soDeDocumentos(escolha);
}

/** Onde enviar o arquivo de cada pessoa de quem o documento obrigatório ainda falta. */
function pendentesDo(
  documento: DocumentoNaTela,
  fontes: FontesDosDocumentosQueFaltam,
): DocumentoQueFalta[] {
  if (!documento.obrigatorio) return [];
  return documento.exigidas
    .filter((e) => situacaoDaExigida(e, documento, fontes) === 'PENDENTE')
    .filter((e) => temOndeEnviar(e, fontes.exigidas))
    .filter((e) => !soParaLeitura(e, fontes.exigidas, fontes.permissao))
    .map((e) => ondeSeEnvia(queRecebe(e, fontes.exigidas)));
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
  fontes: FontesDosDocumentosQueFaltam,
): SituacaoDaExigida {
  if (fontes.situacoes[exigida.chave]?.atendido) return 'CUMPRIDO';
  const { chave } = queRecebe(exigida, fontes.exigidas);
  // O envio sem confirmação não tem os bytes: não conta como enviado.
  const anexados = fontes.arquivos.filter((a) => a.chave === chave && a.situacao !== 'PENDENTE');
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
 * Duas finalidades do mesmo arquivo dão uma falta só. A escolha de um só não se conta à parte quando os
 * documentos pedidos sozinhos já representam um dos que ela oferece.
 *
 * @param atrasoDe Quanto falta para cumprir: quanto maior, mais atrasado.
 */
function semRepetidas<T extends Falta>(
  faltas: readonly T[],
  atrasoDe: (falta: T) => number,
): readonly T[] {
  const campos = (falta: Falta): string => falta.alternativas.map((a) => a.campo).join('|');
  const distintas = [...new Map(faltas.map((f) => [campos(f), f])).values()];
  const sozinhas = distintas.filter((f) => f.alternativas.length === 1);
  const sozinhos = new Map(sozinhas.map((f) => [campos(f), atrasoDe(f)]));
  return distintas.filter(
    (f) =>
      f.alternativas.length === 1 ||
      !f.caminhos.some((caminho) => representado(caminho, sozinhos, atrasoDe(f))),
  );
}

/**
 * Se todos os campos do caminho são pedidos sozinhos e algum está tão atrasado quanto a escolha. O pedido
 * sozinho pode estar cumprido com menos arquivos do que ela pede do mesmo documento.
 */
function representado(
  caminho: readonly string[],
  sozinhos: ReadonlyMap<string, number>,
  atrasoDaEscolha: number,
): boolean {
  const atrasos = caminho.flatMap((campo) => sozinhos.get(campo) ?? []);
  return atrasos.length === caminho.length && Math.max(...atrasos) >= atrasoDaEscolha;
}
