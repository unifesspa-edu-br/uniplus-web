// Os limites do preenchimento do parecer, os mesmos que a API cobra.

/** Caracteres de cada texto do parecer: o de um documento não aceito e o do aceite. */
export const TAMANHO_MAXIMO_DO_TEXTO = 2000;

/** Itens do edital que se pode indicar em um documento não aceito. */
export const MAXIMO_DE_ITENS_DO_EDITAL = 20;

/** Caracteres de cada item do edital indicado. */
export const TAMANHO_DO_ITEM_DO_EDITAL = 20;

export function erroDoMotivo(motivoId: string, oferecidos: ReadonlySet<string>): string {
  return oferecidos.has(motivoId) ? '' : 'Escolha o motivo.';
}

/** `alcance` diz a que o máximo se refere, quando o parecer tem itens em mais de um lugar. */
export function erroDosItens(
  itens: readonly string[],
  itemRecusado: boolean,
  alcance = '',
): string {
  if (itemRecusado) return 'Corrija ou apague o item recusado antes de registrar.';
  return itens.length > MAXIMO_DE_ITENS_DO_EDITAL
    ? `Informe no máximo ${MAXIMO_DE_ITENS_DO_EDITAL} itens do edital${alcance}.`
    : '';
}
