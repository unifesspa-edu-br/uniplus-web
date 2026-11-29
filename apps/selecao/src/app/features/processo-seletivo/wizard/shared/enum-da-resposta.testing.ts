/** O valor de enum como a API o devolve na resposta, para os exemplos dos testes. */
export function rotulado<C extends string>(
  codigo: C,
  rotulo: string = codigo,
): { readonly codigo: C; readonly rotulo: string } {
  return { codigo, rotulo };
}
