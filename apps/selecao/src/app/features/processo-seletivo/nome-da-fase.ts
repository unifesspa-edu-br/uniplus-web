/**
 * O nome da fase pelo código do tipo de fase. Sem o cadastro lido, ou para um código que ele não
 * traz, o próprio código nomeia a fase.
 */
export function nomeDaFasePeloCodigo(
  fases: readonly { readonly codigo: string; readonly nome: string }[],
): (codigo: string) => string {
  const nomes = new Map(fases.map((fase) => [fase.codigo, fase.nome]));
  return (codigo) => nomes.get(codigo) ?? codigo;
}
