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

export function resumoDaListaDeEspera(
  indica: boolean,
  resposta: string | null,
  ofertas: readonly OfertaDaInscricao[],
): string | null {
  if (!indica) return null;
  if (resposta === null) return 'Ainda não escolhida';
  if (resposta === NAO_PARTICIPAR) return 'não participa';
  return ofertas.find((oferta) => oferta.id === resposta)?.nome ?? 'Ainda não escolhida';
}
