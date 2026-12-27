/** Basta um convocado marcado como «não se aplica»: nenhum documento do edital depende do vínculo. */
export function vinculoNaoSeAplica(
  itens: readonly { readonly vinculoAtivo?: { readonly codigo: string } | null }[],
): boolean {
  return itens.some(({ vinculoAtivo }) => vinculoAtivo?.codigo === 'NAO_SE_APLICA');
}
