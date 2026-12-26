import {
  situacaoDoItem,
  type SituacaoDaExigida,
  type SituacaoDeCadaExigida,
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

type Contexto = FontesDosDocumentosQueFaltam & { readonly exigidas: ExigidasPorChave };

interface Falta {
  /** Onde o arquivo entra: um documento, ou as alternativas de uma escolha. */
  readonly alternativas: readonly DocumentoQueFalta[];
  /**
   * Na escolha que um só documento atende, os campos de cada documento: os que ainda faltam.
   * Vazio quando um documento só não a atende.
   */
  readonly caminhos: readonly (readonly string[])[];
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
  const pedidas = exigenciasPedidas(fontes.regras);
  const contexto = { ...fontes, exigidas: new Map(pedidas.map((e) => [e.chave, e])) };
  const faltas = fontes.regras.flatMap((item) => faltasDoItem(item, contexto));
  return semRepetidas(faltas).map(({ alternativas }) => ({
    campo: alternativas[0].campo,
    rotulo: alternativas.map((a) => a.rotulo).join(' ou '),
  }));
}

function faltasDoItem(item: ItemDeComprovacao, contexto: Contexto): readonly Falta[] {
  if (item.forma === 'DOCUMENTO') {
    return pendentesDo(item.documento, contexto).map((d) => ({
      alternativas: [d],
      caminhos: [],
    }));
  }
  if (item.forma === QUANTIDADE_MINIMA_DE_ITENS) return faltaDaEscolha(item, contexto);
  return item.itens.flatMap((i) => faltasDoItem(i, contexto));
}

function faltaDaEscolha(escolha: GrupoDeDocumentos, contexto: Contexto): readonly Falta[] {
  const daExigida: SituacaoDeCadaExigida = (e, d) => situacaoDaExigida(e, d, contexto);
  if (situacaoDoItem(escolha, daExigida) !== 'PENDENTE') return [];
  const pendentes = documentosDosItens(escolha.itens).flatMap((d) => pendentesDo(d, contexto));
  const alternativas = [...new Map(pendentes.map((p) => [p.campo, p])).values()];
  if (alternativas.length === 0) return [];
  const soDocumentos = escolha.itens.every((i) => i.forma === 'DOCUMENTO');
  const umSo = escolha.minimo === 1 && soDocumentos;
  return [{ alternativas, caminhos: umSo ? caminhosDeUmSo(escolha, contexto) : [] }];
}

/** Ver `Falta.caminhos`. O documento de várias pessoas só cumpre a escolha com o arquivo de todas. */
function caminhosDeUmSo(
  escolha: GrupoDeDocumentos,
  contexto: Contexto,
): readonly (readonly string[])[] {
  const campoDe = (e: ExigenciaPedida) => ondeSeEnvia(queRecebe(e, contexto.exigidas)).campo;
  const caminhos = documentosDosItens(escolha.itens).map((documento) =>
    documento.exigidas
      .filter((e) => situacaoDaExigida(e, documento, contexto) === 'PENDENTE')
      .map(campoDe),
  );
  return caminhos.filter((campos) => campos.length > 0);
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
  const apresentacoes = new Set(anexados.map((a) => a.apresentacaoId));
  if (apresentacoes.size < (documento.quantidadeMinima ?? 1)) return 'PENDENTE';
  // Arquivos bastantes e verificados que a avaliação não dá por atendidos: a tela não sabe o que falta.
  return anexados.every((a) => a.situacao === 'VERIFICADO') ? 'CUMPRIDO' : 'EM_VERIFICACAO';
}

/**
 * Duas finalidades do mesmo arquivo dão uma falta só. A escolha de um só não se conta à parte quando
 * os documentos pedidos sozinhos já completam um dos documentos que ela oferece.
 */
function semRepetidas(faltas: readonly Falta[]): readonly Falta[] {
  const campos = (falta: Falta): string => falta.alternativas.map((a) => a.campo).join('|');
  const distintas = [...new Map(faltas.map((f) => [campos(f), f])).values()];
  const sozinhos = new Set(distintas.filter((f) => f.alternativas.length === 1).map(campos));
  return distintas.filter(
    (f) =>
      f.alternativas.length === 1 ||
      !f.caminhos.some((caminho) => caminho.every((campo) => sozinhos.has(campo))),
  );
}
