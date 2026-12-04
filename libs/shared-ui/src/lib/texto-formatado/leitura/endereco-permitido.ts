export function enderecoPermitido(endereco: string): boolean {
  if (/\s|%20/i.test(endereco)) return false;
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(endereco).protocol);
  } catch {
    return false;
  }
}
