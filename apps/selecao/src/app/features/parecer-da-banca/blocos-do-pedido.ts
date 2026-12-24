import { INSCRICOES_POR_PEDIDO } from '@uniplus/shared-data/selecao';

export function blocosDoPedido(ids: readonly string[], limite = INSCRICOES_POR_PEDIDO): string[][] {
  if (!Number.isSafeInteger(limite) || limite < 1) throw new RangeError('Limite inválido');
  const limiteEfetivo = Math.min(limite, INSCRICOES_POR_PEDIDO);
  const blocos: string[][] = [];
  for (let indice = 0; indice < ids.length; indice += limiteEfetivo)
    blocos.push(ids.slice(indice, indice + limiteEfetivo));
  return blocos;
}
