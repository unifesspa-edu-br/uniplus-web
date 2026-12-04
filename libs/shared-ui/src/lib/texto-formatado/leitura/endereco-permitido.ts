export function enderecoPermitido(endereco: string): boolean {
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(endereco).protocol);
  } catch {
    return false;
  }
}
