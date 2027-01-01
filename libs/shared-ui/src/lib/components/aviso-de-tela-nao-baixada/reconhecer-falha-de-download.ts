const INICIOS_DAS_MENSAGENS_DE_DOWNLOAD = [
  'Failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'Importing a module script failed',
] as const;

/**
 * Reconhece a falha do navegador ao baixar o arquivo de uma tela, seja uma rota ou a moldura.
 * Outros erros de rede trazem mensagens parecidas e ficam de fora.
 */
export function ehFalhaDeDownloadDeTela(erro: unknown): boolean {
  if (!(erro instanceof TypeError)) return false;
  return INICIOS_DAS_MENSAGENS_DE_DOWNLOAD.some((inicio) => erro.message.startsWith(inicio));
}
