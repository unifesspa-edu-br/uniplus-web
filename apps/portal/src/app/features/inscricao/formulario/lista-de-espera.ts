import type { OfertaDaInscricao } from '../oferta-da-inscricao';

export const ERRO_LISTA_AUSENTE = 'Falta responder à pergunta da lista de espera.';

export function alternativasDaListaDeEspera(
  primeira: OfertaDaInscricao | null,
  segunda: OfertaDaInscricao | null,
): readonly OfertaDaInscricao[] {
  return [primeira, segunda].filter((oferta): oferta is OfertaDaInscricao => oferta !== null);
}

export function resumoDaListaDeEspera(
  indica: boolean,
  resposta: string | null,
  ofertas: readonly OfertaDaInscricao[],
): string | null {
  if (!indica) return null;
  return ofertas.find((oferta) => oferta.id === resposta)?.nome ?? 'Ainda não escolhida';
}
