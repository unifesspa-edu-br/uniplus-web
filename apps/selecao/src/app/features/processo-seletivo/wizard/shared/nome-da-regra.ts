export function nomeDaRegra(regra: { codigo: string; rotulo?: string | null }): string {
  return regra.rotulo?.trim() || regra.codigo;
}
