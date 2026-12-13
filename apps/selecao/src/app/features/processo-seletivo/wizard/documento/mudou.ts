export function mudou(anterior: unknown, novo: unknown): boolean {
  const vazio = (valor: unknown) =>
    valor == null || valor === '' || (Array.isArray(valor) && valor.length === 0);
  return !(vazio(anterior) && vazio(novo)) && anterior !== novo;
}
