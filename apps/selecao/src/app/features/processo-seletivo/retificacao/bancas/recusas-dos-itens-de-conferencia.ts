import { destinoDaRecusaDaBanca } from './destino-da-recusa-da-banca';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { enderecoNaTela } from '../../wizard/documento/ponteiro/endereco-na-tela';
import {
  escaparSegmento,
  segmentosDoPonteiro,
} from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { recusaSegura } from '../recusa-segura';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';

export function recusasDosItensDeConferencia(
  recusas: readonly RecusaDoProblema[],
  documento: unknown,
  titulo: string,
): ReadonlyMap<string, readonly RecusaOrdenada[]> {
  const resultado = new Map<string, RecusaOrdenada[]>();
  for (const recusa of recusas) {
    const chave = chaveDoItemDaRecusa(documento, recusa);
    if (!chave) continue;
    const ordenada = ordenarRecusa(recusa, titulo);
    resultado.set(chave, [...(resultado.get(chave) ?? []), ordenada]);
  }
  return resultado;
}

function chaveDoItemDaRecusa(documento: unknown, recusa: RecusaDoProblema): string | null {
  const destino = destinoDaRecusaDaBanca(recusa.codigo);
  return destino && destino !== 'item' ? null : chaveDoItem(documento, recusa.campo);
}

function ordenarRecusa(recusa: RecusaDoProblema, titulo: string): RecusaOrdenada {
  return { ...recusaSegura(recusa, titulo), resposta: 0, origem: 'publicacao', aConferir: false };
}

function chaveDoItem(documento: unknown, campo: string): string | null {
  const leitura = segmentosDoPonteiro(campo);
  if (!leitura.lido) return null;
  const indice = leitura.segmentos.indexOf('itensDeConferencia');
  if (indice < 0 || !leitura.segmentos[indice + 1]) return null;
  const prefixo = prefixoDoItem(leitura.segmentos, indice);
  const endereco = enderecoNaTela(documento, prefixo);
  if (!endereco.resolvido) return null;
  const caminho = endereco.endereco.caminho;
  const item = caminho.at(-1);
  const banca = caminho.at(-3);
  return typeof item === 'object' && typeof banca === 'object'
    ? identidadeDoItem(banca.chave, item.chave)
    : null;
}

export function identidadeDoItem(banca: string, item: string): string {
  return JSON.stringify([banca, item]);
}

function prefixoDoItem(segmentos: readonly string[], indice: number): string {
  return (
    '/' +
    segmentos
      .slice(0, indice + 2)
      .map(escaparSegmento)
      .join('/')
  );
}

export function recusasDosItensRetirados(
  recusas: ReadonlyMap<string, readonly RecusaOrdenada[]>,
  documento: Pick<DocumentoDaConfiguracao, 'etapas' | 'cronograma'> | null,
): readonly RecusaOrdenada[] {
  const bancas = [
    ...(documento?.etapas ?? []).flatMap((etapa) => etapa.bancas ?? []),
    ...(documento?.cronograma?.fases ?? []).flatMap((fase) => fase.bancasRequeridas ?? []),
  ];
  const chaves = new Set(bancas.flatMap(identidadesDaBanca));
  return [...recusas]
    .flatMap(([chave, itens]) => (chaves.has(chave) ? [] : itens))
    .sort((primeira, segunda) => primeira.ordem - segunda.ordem);
}

function identidadesDaBanca(banca: DocumentoDaConfiguracaoBanca) {
  return (banca.itensDeConferencia ?? []).map((item) => identidadeDoItem(banca.chave, item.chave));
}
