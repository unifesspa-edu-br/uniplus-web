// Os limites do preenchimento do parecer, os mesmos que a API cobra.

/** Caracteres de cada texto do parecer: o de um documento não aceito e o do aceite. */
export const TAMANHO_MAXIMO_DO_TEXTO = 2000;

/** Caracteres de cada item do edital indicado. */
export const TAMANHO_DO_ITEM_DO_EDITAL = 20;

export function erroDoMotivo(motivoId: string, oferecidos: ReadonlySet<string>): string {
  return oferecidos.has(motivoId) ? '' : 'Escolha o motivo.';
}

export function erroDosItens(itemRecusado: boolean): string {
  return itemRecusado ? 'Corrija ou apague o item recusado antes de registrar.' : '';
}
