export const MENSAGEM_SEM_RESPOSTA =
  'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

/** Título do aviso de um envio sem resposta: não se sabe se o servidor o recebeu. */
export const TITULO_SEM_RESPOSTA = 'Sem resposta do servidor';

/** O que a tela mostra ao reabrir um registro cujo envio anterior ficou sem desfecho. */
export const AVISO_DO_ENVIO_PENDENTE =
  'O envio anterior destes dados ainda não terminou. Envie de novo para concluí-lo; os dados não podem ser alterados até lá.';

/** Título do alerta que mostra só o aviso de um envio sem confirmação. */
export const TITULO_ENVIO_SEM_CONFIRMACAO = 'Envio sem confirmação';

/** Se o texto do erro é, ou traz, o da falta de resposta do servidor. */
export function ehTextoDeFaltaDeResposta(texto: string): boolean {
  return texto.includes(MENSAGEM_SEM_RESPOSTA);
}

/**
 * O título do aviso de um envio, para a tela que só guarda o texto do erro. O texto igual ao aviso
 * do envio pendente leva «Envio sem confirmação»; entre os que sobram, a falta de resposta leva
 * «Sem resposta do servidor», sozinha ou junto do aviso; os demais levam o da tela. A resposta fora
 * do formato da API, mesmo 4xx, recebe o texto de falta de resposta. Não serve para o aviso de uma
 * consulta, em que nada foi enviado.
 */
export function tituloDoAvisoDoEnvio(
  texto: string | readonly string[] | null | undefined,
  tituloDaRecusa: string,
): string {
  const textos = typeof texto === 'string' ? [texto] : (texto ?? []);
  const semAviso = textos.filter((texto) => texto !== AVISO_DO_ENVIO_PENDENTE);
  if (textos.length > 0 && semAviso.length === 0) return TITULO_ENVIO_SEM_CONFIRMACAO;
  const semResposta = semAviso.length > 0 && semAviso.every(ehTextoDeFaltaDeResposta);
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
