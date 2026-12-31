export const MENSAGEM_SEM_RESPOSTA =
  'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

/** Título do aviso de um envio sem resposta: não se sabe se o servidor o recebeu. */
export const TITULO_SEM_RESPOSTA = 'Sem resposta do servidor';

/** Se o texto do erro é, ou traz, o da falta de resposta do servidor. */
export function ehTextoDeFaltaDeResposta(texto: string): boolean {
  return texto.includes(MENSAGEM_SEM_RESPOSTA);
}

/**
 * O título do aviso de um envio, para a tela que só guarda o texto do erro. Quando o texto é o da
 * falta de resposta, o título não afirma falha; com qualquer outro texto, vale o da tela. A resposta
 * fora do formato da API, mesmo 4xx, recebe o texto de falta de resposta e fica sem o da tela. Não
 * serve para o aviso de uma consulta, em que nada foi enviado.
 */
export function tituloDoAvisoDoEnvio(
  texto: string | readonly string[] | null | undefined,
  tituloDaRecusa: string,
): string {
  const textos = typeof texto === 'string' ? [texto] : (texto ?? []);
  const semResposta = textos.length > 0 && textos.every(ehTextoDeFaltaDeResposta);
  return semResposta ? TITULO_SEM_RESPOSTA : tituloDaRecusa;
}

/**
 * A falha do envio em uma frase só, como a anunciada por leitor de tela. `falha` é a frase da
 * recusa, sem ponto final; `assunto` mantém, na falta de resposta, de que item se trata.
 */
export function fraseDaFalhaDoEnvio(motivo: string, falha: string, assunto: string): string {
  const abertura = tituloDoAvisoDoEnvio(motivo, falha);
  return `${abertura === falha ? falha : `${abertura} (${assunto})`}. ${motivo}`;
}
