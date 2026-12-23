interface NaoEnviado {
  /** O que a pessoa digitou e a API ainda não tem. */
  readonly respostas: boolean;
  /** Documentos acrescentados ou retirados depois do último envio, que a API guarda. */
  readonly documentos: boolean;
}

const DOCUMENTOS_SEM_VALER =
  'Os documentos que você acrescentou ou retirou só valem depois que você enviar o formulário de novo.';

/** O que a pessoa perde, ou deixa sem valer, se sair agora. */
export function mensagemDeSaida(
  { respostas, documentos }: NaoEnviado,
  aceitaRascunho: boolean,
): string {
  if (!documentos) {
    const falta = aceitaRascunho ? 'salvas' : 'enviadas';
    return `As alterações não ${falta} serão perdidas.`;
  }
  return respostas
    ? `As respostas alteradas serão perdidas. ${DOCUMENTOS_SEM_VALER}`
    : DOCUMENTOS_SEM_VALER;
}
