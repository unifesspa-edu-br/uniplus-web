export function partesDoCodigo(codigo: string): readonly string[] {
  return codigo.split(/(?<=[._])/).concat(/[._]$/.test(codigo) ? [''] : []);
}
