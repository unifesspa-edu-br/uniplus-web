import type { ListaPorCursor } from '@uniplus/shared-core/http';

type ListaAnunciada = Pick<ListaPorCursor<unknown>, 'carregando' | 'situacao' | 'itens' | 'total'>;

/** Como a lista chama o que conta, no singular e no plural. */
export interface NomeDoQueSeConta {
  readonly um: string;
  readonly varios: string;
}

/**
 * O texto da região de situação de uma lista lida por páginas; vazio quando outro aviso já diz o que
 * houve.
 *
 * @param assunto o que a lista mostra, dito antes das contagens.
 */
export function anuncioDaLista(
  lista: ListaAnunciada,
  { um, varios }: NomeDoQueSeConta,
  assunto = '',
): string {
  if (lista.carregando()) return 'Carregando';
  const nestaPagina = lista.itens().length;
  if (lista.situacao().estado !== 'lido' || nestaPagina === 0) return '';
  const inicio = assunto ? `${assunto}: ` : '';
  const pagina = `${nestaPagina} nesta página`;
  const total = lista.total();
  if (total === null) return `${inicio}${pagina}.`;
  return `${inicio}${total} ${total === 1 ? um : varios} no total, ${pagina}.`;
}
