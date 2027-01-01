export const EVENTO_CODIGO_INICIAL_EXECUTADO = 'uniplus:codigo-inicial-executado';
export const EVENTO_FALHA_NA_ABERTURA = 'uniplus:falha-na-abertura';

/**
 * Avisa o script de abertura de que o código inicial executou, para que a mensagem de falha não
 * apareça quando o carregamento termina.
 */
export function informarCodigoInicialExecutado(documento: Document): void {
  documento.dispatchEvent(new Event(EVENTO_CODIGO_INICIAL_EXECUTADO));
}

/**
 * Registra a falha no console e avisa o script de abertura para mostrar a mensagem de que o
 * aplicativo não abriu.
 */
export function avisarFalhaNaAbertura(documento: Document, erro: unknown): void {
  console.error(erro);
  documento.dispatchEvent(new Event(EVENTO_FALHA_NA_ABERTURA));
}
