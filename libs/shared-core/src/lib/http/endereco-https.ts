const COMECO_DE_ENDERECO_HTTPS = /^https:\/\//i;

/**
 * O texto, como veio, quando é um endereço `https://` válido; `null` nos demais casos. O começo
 * `https://` é exigido por inteiro, com as duas barras.
 */
export function enderecoHttps(texto: string | null): string | null {
  if (texto === null || !COMECO_DE_ENDERECO_HTTPS.test(texto)) return null;
  try {
    new URL(texto);
    return texto;
  } catch {
    return null;
  }
}
