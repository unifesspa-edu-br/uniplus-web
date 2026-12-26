/** Como a tela chama a inscrição cujo número não veio: pelo fim do código, sem dado da pessoa. */
export function identificacaoSemNumero(inscricaoId: string): string {
  return `sem número, código ${inscricaoId.slice(-6).toUpperCase()}`;
}
