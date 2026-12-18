import { INSCRICOES_POR_PEDIDO } from '@uniplus/shared-data/selecao';
import type { LinhaDaDecisao } from './linha-da-decisao';

export function idsParaDeferirNaPagina(linhas: readonly LinhaDaDecisao[]): string[] {
  return linhas
    .filter((linha) => linha.podeDeferir && !linha.parecerVigente)
    .map((linha) => linha.inscricao.id);
}
export function blocosDoPedido(ids: readonly string[], limite = INSCRICOES_POR_PEDIDO): string[][] {
  if (!Number.isSafeInteger(limite) || limite < 1) throw new RangeError('Limite inválido');
  const limiteEfetivo = Math.min(limite, INSCRICOES_POR_PEDIDO);
  const blocos: string[][] = [];
  for (let indice = 0; indice < ids.length; indice += limiteEfetivo)
    blocos.push(ids.slice(indice, indice + limiteEfetivo));
  return blocos;
}
export function textoDaConfirmacao(quantidade: number): string {
  return `Confirmar deferimento de ${quantidade} ${quantidade === 1 ? 'inscrição' : 'inscrições'}`;
}
export function textoDoProgresso(feitas: number, total: number): string {
  return `Deferidas ${feitas.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`;
}
