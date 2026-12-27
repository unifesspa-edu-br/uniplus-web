import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';
import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import {
  recusaVista,
  type RecusaDoCampo,
  type TabelaDeRecusas,
} from '@uniplus/shared-ui/components';

import { ehCampoDeData, pedeAData } from './datas-do-documento';
import type { DocumentoADecidir } from './documento-a-decidir';
import type { CampoDoDocumento, ErrosDosDocumentos } from './erros-dos-documentos';
import type { ValoresDosDocumentos } from './formulario-do-documento';
import type { DecisaoNoPedido } from './pedido-dos-documentos';

/** O que há na tela agora: só neles uma recusa pode aparecer junto ao campo. */
export interface DocumentosEmTela {
  readonly documentos: readonly DocumentoADecidir[];
  readonly valores: ValoresDosDocumentos;
}

export interface RecusasNosDocumentos {
  readonly erros: ErrosDosDocumentos;
  /** As que não têm campo de documento em tela, na ordem em que vieram. */
  readonly restantes: readonly ProblemValidationError[];
}

interface Destino {
  readonly id: string;
  readonly campo: CampoDoDocumento;
}

const CAMPO_DE_DOCUMENTO =
  /^itens\[(\d+)\](?:\.(itemId|resultado|motivoId|texto|itensDoEdital|dataDeEmissao|dataDeVencimento)(?:\[(\d+)\])?)?$/;
const SEM_DECISAO = 'parecer_da_banca.item_sem_decisao';

export function identificadorDaCausa(causa: ProblemValidationError, lista: string): string | null {
  const achado = causa.identificadores?.find((item) => item.lista === lista);
  return achado?.identificador ?? null;
}

function destinoNoDocumento(
  causa: ProblemValidationError,
  enviados: readonly DecisaoNoPedido[],
): Destino | null {
  if (!causa.field?.startsWith('itens')) return null;
  const [, posicao, campo] = CAMPO_DE_DOCUMENTO.exec(causa.field) ?? [];
  const id = identificadorDaCausa(causa, 'itens') ?? enviados[Number(posicao)]?.itemId;
  if (!id) return null;
  return { id, campo: campoApontado(causa, posicao, campo) };
}

/** Sem posição no pedido, só a falta de decisão tem campo: os demais ficam no documento. */
function campoApontado(
  causa: ProblemValidationError,
  posicao: string | undefined,
  campo: string | undefined,
): CampoDoDocumento {
  if (posicao === undefined) return causa.code.endsWith(SEM_DECISAO) ? 'resultado' : 'geral';
  return campo && campo !== 'itemId' ? (campo as CampoDoDocumento) : 'geral';
}

/** Os campos de um documento só existem na tela enquanto a decisão dele os pede. */
function estaEmTela({ id, campo }: Destino, tela: DocumentosEmTela): boolean {
  const documento = tela.documentos.find((candidato) => candidato.itemId === id);
  if (!documento) return false;
  if (campo === 'geral') return true;
  if (campo === 'resultado') return !documento.semAcesso;
  const resultado = tela.valores[id]?.resultado;
  if (ehCampoDeData(campo)) return pedeAData(documento.datasQuandoAceito, campo, resultado);
  return resultado === ResultadoDoDocumentoCodigo.NAO_ACEITO;
}

/** A recusa de um item do edital diz qual foi. */
function textoDaCausa(causa: ProblemValidationError, enviados: readonly DecisaoNoPedido[]): string {
  const [, posicao, campo, item] = CAMPO_DE_DOCUMENTO.exec(causa.field ?? '') ?? [];
  if (campo !== 'itensDoEdital' || item === undefined) return causa.message;
  const recusado = enviados[Number(posicao)]?.itensDoEdital?.[Number(item)];
  return recusado ? `${recusado}: ${causa.message}` : causa.message;
}

function comTexto(anterior: string | undefined, texto: string): string {
  return anterior ? `${anterior} ${texto}` : texto;
}

/** Os textos de um grupo de campos com mais um, no campo apontado. */
export function comMaisUm<T extends Readonly<Partial<Record<string, string>>>>(
  campos: T,
  campo: string,
  texto: string,
): T {
  return { ...campos, [campo]: comTexto(campos[campo], texto) };
}

function marcar(erros: ErrosDosDocumentos, destino: Destino, texto: string): ErrosDosDocumentos {
  const doDocumento = comMaisUm(erros[destino.id] ?? {}, destino.campo, texto);
  return { ...erros, [destino.id]: doDocumento };
}

/** Cada recusa de documento no seu campo, por posição e identificador. */
export function recusasNosDocumentos(
  causas: readonly ProblemValidationError[],
  enviados: readonly DecisaoNoPedido[],
  tela: DocumentosEmTela,
): RecusasNosDocumentos {
  let erros: ErrosDosDocumentos = {};
  const restantes: ProblemValidationError[] = [];
  for (const causa of causas) {
    const destino = destinoNoDocumento(causa, enviados);
    if (destino && estaEmTela(destino, tela)) {
      erros = marcar(erros, destino, textoDaCausa(causa, enviados));
    } else restantes.push(causa);
  }
  return { erros, restantes };
}

/** A causa sem campo na tela; a de um documento diz de qual, quando ele ainda está lá. */
function causaNoResumo(
  problema: ProblemDetails,
  causa: ProblemValidationError,
  documentos: readonly DocumentoADecidir[],
  tabela: TabelaDeRecusas,
): RecusaDoCampo {
  const sozinha = { problema: { ...problema, errors: [causa] }, incerta: false };
  const [geral] = recusaVista(sozinha, {}, tabela).gerais;
  const id = identificadorDaCausa(causa, 'itens');
  const titulo = documentos.find((documento) => documento.itemId === id)?.titulo;
  return titulo ? { ...geral, mensagem: `${titulo}: ${geral.mensagem}` } : geral;
}

/** As causas sem campo na tela, para o resumo, sem repetir a mesma frase. */
export function causasNoResumo(
  causas: readonly ProblemValidationError[],
  problema: ProblemDetails,
  documentos: readonly DocumentoADecidir[],
  tabela: TabelaDeRecusas,
): readonly RecusaDoCampo[] {
  const noResumo = causas.map((causa) => causaNoResumo(problema, causa, documentos, tabela));
  const porTexto = new Map(noResumo.map((causa) => [`${causa.codigo} ${causa.mensagem}`, causa]));
  return [...porTexto.values()];
}
