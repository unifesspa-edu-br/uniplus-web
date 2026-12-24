import type { ClausulasNoWire, OperadorNaResposta } from '@uniplus/shared-inscricao/formulario';

/** As condições de um item como a API as recebe ou devolve: alternativas de condições. */
export type CondicoesDoItem = ClausulasNoWire<OperadorNaResposta> | null | undefined;

/** O que se mostra de um item que a banca confere. */
export interface ItemDeConferencia {
  readonly chave: string;
  readonly texto: string;
  readonly condicoes?: CondicoesDoItem;
}

/** Se algum item vale só para quem satisfaz uma condição. */
export function temItemComCondicao({
  itens,
}: {
  readonly itens: readonly ItemDeConferencia[];
}): boolean {
  return itens.some((item) => item.condicoes?.length);
}
