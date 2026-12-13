import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { enderecoNaTela } from '../../wizard/documento/ponteiro/endereco-na-tela';
import {
  escaparSegmento,
  segmentosDoPonteiro,
} from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { recusaSegura } from '../recusa-segura';

type Destino = { tipo: 'fase' | 'etapa'; chave: string; campo: string; posicao: number };

export function recusasDaAutoridade(
  recusas: readonly RecusaDoProblema[],
  documento: unknown,
  destino: Destino,
): RecusaOrdenada[] {
  return recusas
    .filter((recusa) => pertence(recusa.campo, documento, destino))
    .map((recusa) => ({
      ...recusaSegura(recusa, ''),
      resposta: 0,
      origem: 'publicacao',
      aConferir: false,
    }));
}

function pertence(ponteiro: string, documento: unknown, destino: Destino): boolean {
  const leitura = segmentosDoPonteiro(ponteiro);
  if (!leitura.lido) return false;
  const partes = leitura.segmentos;
  const inicio = destino.tipo === 'fase' ? 3 : 2;
  const prefixo = '/' + partes.slice(0, inicio).map(escaparSegmento).join('/');
  const endereco = enderecoNaTela(documento, prefixo);
  if (!endereco.resolvido) return false;
  const lugar = endereco.endereco.caminho[inicio - 1];
  if (typeof lugar !== 'object' || lugar.chave !== destino.chave) return false;
  if (partes[inicio] !== destino.campo) return false;
  return mesmaPosicao(partes, inicio, destino);
}

function mesmaPosicao(partes: readonly string[], inicio: number, destino: Destino): boolean {
  return (
    destino.campo === 'regraRecurso' ||
    destino.campo === 'regraDeDivisaoDeVotos' ||
    Number(partes[inicio + 1]) === destino.posicao
  );
}
