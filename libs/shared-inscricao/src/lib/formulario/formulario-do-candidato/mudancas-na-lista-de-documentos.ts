import { situacaoDoItem } from './atendimento-das-exigencias';
import type { DocumentoAvaliado } from './documentos-avaliados';
import { temObrigatorioExigido } from './documentos-que-faltam';
import { campoDaExigencia } from './envio-de-documentos';
import {
  type DocumentoNaTela,
  type ExigenciaPedida,
  exigenciasPedidas,
  type GrupoDeDocumentos,
  type ItemDeComprovacao,
} from './regras-de-documentos';
import {
  ehEscolha,
  soDeDocumentos,
  textoDasAlternativas,
  textoDaUnidade,
} from './textos-das-regras-de-documentos';

/** O que mudou num documento pedido, ou numa escolha entre documentos, de uma avaliação para outra. */
export interface MudancaNaLista {
  /** A exigência e a pessoa ou, na escolha, o grupo dela. */
  readonly id: string;
  readonly tipo:
    | 'PASSOU'
    | 'DEIXOU'
    | 'FICOU_OBRIGATORIO'
    | 'FICOU_FACULTATIVO'
    /** O mesmo documento, pedido por outra exigência: só há o que dizer do arquivo. */
    | 'CONTINUA'
    | 'MUDOU_A_ESCOLHA';
  /** Nulo no documento que não é uma escolha entre documentos. */
  readonly escolha: EscolhaPedida | null;
  /** O nome do documento e o da pessoa; na escolha, as alternativas. */
  readonly texto: string;
  readonly obrigatorio: boolean;
  /** O que houve com o arquivo que a pessoa já tinha anexado; nulo quando não há o que dizer. */
  readonly arquivo: 'MANTIDO' | 'ANEXAR_DE_NOVO' | null;
  /** Onde anexar de novo. */
  readonly campo: string | null;
}

/** O que uma escolha entre documentos pede. */
export interface EscolhaPedida {
  readonly minimo: number;
  /** Falso quando alguma alternativa é um conjunto de documentos. */
  readonly soDocumentos: boolean;
  /** As alternativas sem a quantidade, para a frase que já a diz. */
  readonly alternativas: string;
}

/** Os documentos em que esta página viu arquivo, pedidos agora ou não, pela chave da exigência e da pessoa. */
export type DocumentosComArquivo = ReadonlyMap<
  string,
  Pick<DocumentoAvaliado, 'tipoDocumentoCodigo' | 'ocorrenciaId'>
>;

/** Duas avaliações seguidas e o que se sabia dos arquivos quando a segunda chegou. */
export interface ListasComparadas {
  readonly antes: readonly DocumentoAvaliado[];
  readonly depois: readonly DocumentoAvaliado[];
  readonly comArquivo: DocumentosComArquivo;
}

/** O que se sabe dos arquivos depois da mudança. */
export interface ArquivosDepoisDaMudanca {
  /** Onde há arquivo agora. */
  readonly comArquivo: DocumentosComArquivo;
  /** Os documentos que ganharam ou perderam arquivo desde a mudança. */
  readonly alterados: ReadonlySet<string>;
}

/** O que se sabe dos arquivos: onde havia um quando a lista mudou e o que houve depois. */
interface SabidoDosArquivos {
  readonly comArquivo: DocumentosComArquivo;
  readonly depoisDaMudanca: ArquivosDepoisDaMudanca;
}

/** Monta a estrutura de regras dos documentos com os integrantes que o formulário tem agora. */
export type MontagemDasRegras = (
  documentos: readonly DocumentoAvaliado[],
) => readonly ItemDeComprovacao[];

/**
 * O que mudou entre duas listas de documentos: cada documento fora de escolha, por integrante quando se
 * repete, e cada escolha inteira. A escolha que continua só muda quando muda o conteúdo dela — as
 * exigências e os integrantes, não o nome que eles têm na tela, que muda quando outro integrante sai.
 *
 * As duas listas são montadas com os integrantes de agora. Assim, o que era de quem a pessoa tirou do
 * formulário fica fora das duas: foi ela quem tirou, e não há o que lhe dizer.
 */
export function mudancasNaLista(
  listas: ListasComparadas,
  emRegras: MontagemDasRegras,
  depoisDaMudanca: ArquivosDepoisDaMudanca = {
    comArquivo: listas.comArquivo,
    alterados: new Set(),
  },
): readonly MudancaNaLista[] {
  const antes = unidadesPorId(emRegras(listas.antes));
  const depois = unidadesPorId(emRegras(listas.depois));
  const trocas = trocasDeExigencia(ausentesEm(antes, depois), ausentesEm(depois, antes));
  const emUnidades = { antes, depois, trocas };
  const { comArquivo } = listas;
  return [...oQueEPedido(emUnidades, { comArquivo, depoisDaMudanca }), ...oQueSaiu(emUnidades)];
}

interface ListasEmUnidades {
  readonly antes: UnidadesPorId;
  readonly depois: UnidadesPorId;
  /** A exigência que entrou e a que saiu no lugar dela. */
  readonly trocas: ReadonlyMap<Unidade, Unidade>;
}

function oQueEPedido(
  { antes, depois, trocas }: ListasEmUnidades,
  { comArquivo, depoisDaMudanca }: SabidoDosArquivos,
): readonly MudancaNaLista[] {
  const arquivos = { comArquivo, antes: chavesPedidas(antes), depois: chavesPedidas(depois) };
  return [...depois.values()].flatMap((atual) => {
    const tipo = tipoDaMudanca(atual, antes.get(atual.id), trocas.get(atual));
    if (tipo === null) return [];
    const dita = arquivoDa(atual, arquivos);
    if (tipo === 'CONTINUA' && dita.nota.arquivo === null) return [];
    // A linha do documento fica até o aviso ser fechado, mesmo quando a nota já não vale.
    return [{ ...descrita(tipo, atual), ...notaEmDia(dita, atual, depoisDaMudanca) }];
  });
}

function oQueSaiu({ antes, depois, trocas }: ListasEmUnidades): readonly MudancaNaLista[] {
  const trocadas = new Set(trocas.values());
  return ausentesEm(depois, antes)
    .filter((u) => !trocadas.has(u))
    .map((u) => ({ ...descrita('DEIXOU', u), ...SEM_NOTA }));
}

function unidadesPorId(regras: readonly ItemDeComprovacao[]): UnidadesPorId {
  return new Map(regras.flatMap(unidades).map((u) => [u.id, u]));
}

/** O que há na outra lista e falta nesta. */
function ausentesEm(esta: UnidadesPorId, outra: UnidadesPorId): readonly Unidade[] {
  return [...outra.values()].filter((u) => !esta.has(u.id));
}

/**
 * A obrigatoriedade é fixa em cada exigência: o documento que muda de obrigatório para facultativo é uma
 * exigência que sai e outra que entra, do mesmo tipo e da mesma pessoa. Com mais de uma de um dos lados,
 * não se sabe qual tomou o lugar de qual, e elas ficam separadas.
 */
function trocasDeExigencia(
  entraram: readonly Unidade[],
  sairam: readonly Unidade[],
): ReadonlyMap<Unidade, Unidade> {
  const queEntraram = unicasPorDocumento(entraram);
  const queSairam = unicasPorDocumento(sairam);
  return new Map(
    [...queEntraram].flatMap(([documento, entrou]) => {
      const saiu = queSairam.get(documento);
      return saiu ? [[entrou, saiu]] : [];
    }),
  );
}

/** As unidades fora de escolha que são as únicas do tipo de documento e da pessoa. */
function unicasPorDocumento(lista: readonly Unidade[]): ReadonlyMap<string, Unidade> {
  const porDocumento = new Map<string, Unidade[]>();
  for (const unidade of lista.filter((u) => !u.escolha)) {
    const [{ tipoDocumentoCodigo, ocorrenciaId }] = unidade.exigidas;
    const documento = JSON.stringify([tipoDocumentoCodigo, ocorrenciaId]);
    porDocumento.set(documento, [...(porDocumento.get(documento) ?? []), unidade]);
  }
  return new Map(
    [...porDocumento].flatMap(([documento, doMesmo]) =>
      doMesmo.length === 1 ? [[documento, doMesmo[0]]] : [],
    ),
  );
}

function tipoDaMudanca(
  atual: Unidade,
  anterior: Unidade | undefined,
  trocada: Unidade | undefined,
): MudancaNaLista['tipo'] | null {
  const antes = anterior ?? trocada;
  if (!antes) return 'PASSOU';
  if (anterior && anterior.conteudo !== atual.conteudo) return 'MUDOU_A_ESCOLHA';
  if (antes.obrigatorio === atual.obrigatorio) return anterior ? null : 'CONTINUA';
  return atual.obrigatorio ? 'FICOU_OBRIGATORIO' : 'FICOU_FACULTATIVO';
}

function descrita(
  tipo: MudancaNaLista['tipo'],
  { id, escolha, texto, obrigatorio }: Unidade,
): Omit<MudancaNaLista, 'arquivo' | 'campo'> {
  return { id, tipo, escolha: escolha && pedidaNa(escolha), texto, obrigatorio };
}

function pedidaNa(grupo: GrupoDeDocumentos): EscolhaPedida {
  return {
    minimo: grupo.minimo,
    soDocumentos: soDeDocumentos(grupo),
    alternativas: textoDasAlternativas(grupo),
  };
}

type NotaDoArquivo = Pick<MudancaNaLista, 'arquivo' | 'campo'>;

const SEM_NOTA: NotaDoArquivo = { arquivo: null, campo: null };

/** A nota sobre o arquivo e os documentos de que ela fala. */
interface NotaSobreDocumentos {
  readonly nota: NotaDoArquivo;
  readonly sobre: readonly ExigenciaPedida[];
}

/** Os documentos com arquivo e as exigências pedidas antes e depois, pela chave delas. */
interface ArquivosNaMudanca {
  readonly comArquivo: DocumentosComArquivo;
  readonly antes: ReadonlySet<string>;
  readonly depois: ReadonlySet<string>;
}

/**
 * O que houve com o arquivo no que passou a ser pedido. O arquivo é da exigência e da pessoa, e volta com
 * ela (UNI-REQ-0168): a que já o tem não se pede de novo. Pede-se o que falta quando a página viu arquivo
 * em outra do mesmo tipo de documento e, na escolha, ela ainda não está cumprida.
 */
function arquivoDa(
  { exigidas, escolha }: Unidade,
  arquivos: ArquivosNaMudanca,
): NotaSobreDocumentos {
  const entraram = exigidas.filter((e) => !arquivos.antes.has(e.chave));
  const temArquivo = (e: ExigenciaPedida): boolean => arquivos.comArquivo.has(e.chave);
  const semOArquivo = entraram.find((e) => !temArquivo(e) && haviaArquivoEmOutra(e, arquivos));
  if (semOArquivo && !cumprida(escolha, temArquivo)) {
    return { nota: anexarDeNovo(semOArquivo), sobre: [semOArquivo] };
  }
  return mantidos(entraram.filter(temArquivo));
}

function mantidos(sobre: readonly ExigenciaPedida[]): NotaSobreDocumentos {
  return { nota: sobre.length > 0 ? { arquivo: 'MANTIDO', campo: null } : SEM_NOTA, sobre };
}

/**
 * A nota deixa de valer quando muda o arquivo dos documentos de que ela fala; a que pede para anexar de
 * novo, também quando os arquivos de agora já cumprem a escolha. O arquivo de outra alternativa, sozinho,
 * não a apaga.
 */
function notaEmDia(
  { nota, sobre }: NotaSobreDocumentos,
  { escolha }: Unidade,
  { comArquivo, alterados }: ArquivosDepoisDaMudanca,
): NotaDoArquivo {
  const mexida = sobre.every((e) => alterados.has(e.chave));
  const dispensada =
    nota.arquivo === 'ANEXAR_DE_NOVO' && cumprida(escolha, (e) => comArquivo.has(e.chave));
  return mexida || dispensada ? SEM_NOTA : nota;
}

/** O documento solto tem uma exigência só: sem arquivo nela, não há o que o cumpra. */
function cumprida(
  escolha: GrupoDeDocumentos | null,
  temArquivo: (exigida: ExigenciaPedida) => boolean,
): boolean {
  if (escolha === null) return false;
  return situacaoDoItem(escolha, (e) => (temArquivo(e) ? 'CUMPRIDO' : 'PENDENTE')) === 'CUMPRIDO';
}

function anexarDeNovo({ exigenciaId, ocorrenciaId }: ExigenciaPedida): NotaDoArquivo {
  return { arquivo: 'ANEXAR_DE_NOVO', campo: campoDaExigencia(exigenciaId, ocorrenciaId) };
}

/** Se a página viu arquivo em outra exigência do mesmo tipo e da mesma pessoa, que já não é pedida. */
function haviaArquivoEmOutra(
  { tipoDocumentoCodigo, ocorrenciaId }: ExigenciaPedida,
  { comArquivo, depois }: ArquivosNaMudanca,
): boolean {
  return [...comArquivo].some(
    ([chave, outra]) =>
      outra.tipoDocumentoCodigo === tipoDocumentoCodigo &&
      outra.ocorrenciaId === ocorrenciaId &&
      !depois.has(chave),
  );
}

function chavesPedidas(lista: UnidadesPorId): ReadonlySet<string> {
  return new Set([...lista.values()].flatMap((u) => u.exigidas.map((e) => e.chave)));
}

/**
 * O que se compara: um documento pedido, ou uma escolha em que algo já é pedido. O conteúdo identifica
 * a estrutura e as exigências de cada integrante, sem o texto.
 */
interface Unidade {
  readonly id: string;
  /** O grupo, quando a unidade é uma escolha inteira. */
  readonly escolha: GrupoDeDocumentos | null;
  readonly texto: string;
  readonly conteudo: string;
  readonly obrigatorio: boolean;
  /** As exigências já pedidas: uma só, fora de escolha. */
  readonly exigidas: readonly ExigenciaPedida[];
}

type UnidadesPorId = ReadonlyMap<string, Unidade>;

function unidades(elemento: ItemDeComprovacao): readonly Unidade[] {
  if (elemento.forma === 'DOCUMENTO') return unidadesDoDocumento(elemento.documento);
  if (!ehEscolha(elemento)) return elemento.itens.flatMap(unidades);
  return algoPedido(elemento) ? [unidadeDaEscolha(elemento)] : [];
}

function unidadesDoDocumento({ exigidas, obrigatorio }: DocumentoNaTela): readonly Unidade[] {
  return exigidas.map((exigencia) => ({
    id: exigencia.chave,
    escolha: null,
    texto: exigencia.texto,
    conteudo: exigencia.chave,
    obrigatorio,
    exigidas: [exigencia],
  }));
}

function unidadeDaEscolha(elemento: GrupoDeDocumentos): Unidade {
  return {
    id: elemento.chave,
    escolha: elemento,
    texto: textoDaUnidade(elemento).texto,
    conteudo: conteudoDe(elemento),
    obrigatorio: temObrigatorioExigido(elemento),
    exigidas: exigenciasPedidas(elemento.itens),
  };
}

/** A estrutura da regra com as exigências de cada regra de documento — as do item juntado, uma por integrante. */
function conteudoDe(elemento: ItemDeComprovacao): string {
  if (elemento.forma === 'DOCUMENTO') return chavesDoDocumento(elemento.documento).join('+');
  return `${elemento.forma}${elemento.minimo}(${elemento.itens.map(conteudoDe).join(',')})`;
}

/** As chaves `exigência:ocorrência` da regra de documento: as do item juntado, ou a dela. */
function chavesDoDocumento(documento: DocumentoNaTela): readonly string[] {
  return documento.juntado ? documento.exigidas.map((e) => e.chave) : [documento.chave];
}

function algoPedido(elemento: ItemDeComprovacao): boolean {
  return elemento.forma === 'DOCUMENTO'
    ? elemento.documento.exigido
    : elemento.itens.some(algoPedido);
}
