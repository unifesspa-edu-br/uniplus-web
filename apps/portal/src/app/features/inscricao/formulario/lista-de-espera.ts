import type { OfertaDaInscricao } from '../oferta-da-inscricao';

/** Resposta explícita de não participação, distinta de uma pergunta ainda não respondida. */
export const NAO_PARTICIPAR = 'nao-participar';

export function alternativasDaListaDeEspera(
  primeira: OfertaDaInscricao | null,
  segunda: OfertaDaInscricao | null,
): readonly OfertaDaInscricao[] {
  return [primeira, segunda].filter((oferta): oferta is OfertaDaInscricao => oferta !== null);
}

export function cursoDaListaDeEspera(resposta: string | null): string | null {
  return resposta === NAO_PARTICIPAR ? null : resposta;
}
