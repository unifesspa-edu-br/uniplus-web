import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import {
  enderecoNaTela,
  type PassoDoEndereco,
} from '../../wizard/documento/ponteiro/endereco-na-tela';
import {
  escaparSegmento,
  segmentosDoPonteiro,
} from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { recusaSegura } from '../recusa-segura';

export function recusasDasBancasNoDocumento(
  recusas: readonly RecusaDoProblema[],
  documento: unknown,
  titulo: string,
): ReadonlyMap<string, readonly RecusaOrdenada[]> {
  const porBanca = new Map<string, RecusaOrdenada[]>();
  for (const recusa of recusas) {
    const endereco = enderecoDaBanca(documento, recusa.campo);
    const chave = endereco.resolvido ? chaveDaBanca(endereco.endereco.caminho) : null;
    if (!chave) continue;
    porBanca.set(chave, [...(porBanca.get(chave) ?? []), ordenarRecusa(recusa, titulo)]);
  }
  return porBanca;
}

function enderecoDaBanca(documento: unknown, ponteiro: string) {
  const leitura = segmentosDoPonteiro(ponteiro);
  if (!leitura.lido) return enderecoNaTela(documento, ponteiro);
  const segmentos = leitura.segmentos;
  const tamanho = tamanhoDoPrefixoDaBanca(segmentos);
  if (!tamanho || segmentos.length < tamanho) return enderecoNaTela(null, '/');
  return enderecoNaTela(
    documento,
    '/' + segmentos.slice(0, tamanho).map(escaparSegmento).join('/'),
  );
}

function tamanhoDoPrefixoDaBanca(segmentos: readonly string[]): number {
  if (
    segmentos[0] === 'cronograma' &&
    segmentos[1] === 'fases' &&
    segmentos[3] === 'bancasRequeridas'
  )
    return 5;
  if (segmentos[0] === 'etapas' && segmentos[2] === 'bancas') return 4;
  return 0;
}

function chaveDaBanca(caminho: readonly PassoDoEndereco[]): string | null {
  const fase =
    caminho[0] === 'cronograma' &&
    caminho[1] === 'fases' &&
    typeof caminho[2] === 'object' &&
    caminho[3] === 'bancasRequeridas';
  const etapa =
    caminho[0] === 'etapas' && typeof caminho[1] === 'object' && caminho[2] === 'bancas';
  const banca = caminho[fase ? 4 : etapa ? 3 : -1];
  return typeof banca === 'object' ? banca.chave : null;
}

function ordenarRecusa(recusa: RecusaDoProblema, titulo: string): RecusaOrdenada {
  return { ...recusaSegura(recusa, titulo), resposta: 0, origem: 'publicacao', aConferir: false };
}

export function recusasDasBancasRetiradas(
  recusas: ReadonlyMap<string, readonly RecusaOrdenada[]>,
  documento: DocumentoDaConfiguracao | null,
): readonly RecusaOrdenada[] {
  const chaves = new Set(
    [
      ...(documento?.cronograma?.fases ?? []).flatMap((fase) => fase.bancasRequeridas ?? []),
      ...(documento?.etapas ?? []).flatMap((etapa) => etapa.bancas ?? []),
    ].map((banca) => banca.chave),
  );
  return [...recusas]
    .flatMap(([chave, itens]) => (chaves.has(chave) ? [] : itens))
    .sort((primeira, segunda) => primeira.ordem - segunda.ordem);
}
