const PADRAO_CPF_FORMATADO = /\b\d{3}\.(\d{3})\.(\d{3})-\d{2}\b/g;
const PADRAO_CPF_DIGITOS = /\b(\d{3})(\d{3})(\d{3})(\d{2})\b/g;
const PADRAO_BEARER = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const PADRAO_JWT = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const PADRAO_SEGREDO = /("(?:password|senha|access_token|client_secret)"\s*:\s*")[^"]*(")/gi;

export function mascararCpf(texto: string): string {
  return texto
    .replace(PADRAO_CPF_FORMATADO, '***.$1.$2-**')
    .replace(PADRAO_CPF_DIGITOS, '***.$2.$3-**');
}

export function higienizarTextoRelatorio(texto: string): string {
  return mascararCpf(texto)
    .replace(PADRAO_BEARER, 'Bearer ***')
    .replace(PADRAO_JWT, '***jwt***')
    .replace(PADRAO_SEGREDO, '$1***$2');
}
