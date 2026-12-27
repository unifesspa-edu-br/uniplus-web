import type { MotivoDaPreAnaliseDto, PreAnaliseDoCadastroDto } from '@uniplus/shared-data/selecao';

// Duas regras do pedido de reenvio ainda em decisão: se o motivo é obrigatório e de onde vem a
// lista oferecida. Quem as mudar, muda aqui.

export const MOTIVO_DO_REENVIO_OBRIGATORIO = true;

export function motivosDoReenvio(
  preAnalise: PreAnaliseDoCadastroDto | null | undefined,
): readonly MotivoDaPreAnaliseDto[] {
  return preAnalise?.motivos ?? [];
}

/** Fica junto do campo, que é opcional, para quem avalia dizer o que corrigir. */
export const ORIENTACAO_DA_EXPLICACAO =
  'Diga o que precisa ser corrigido. Exemplo: «A segunda página do contracheque está ' +
  'ilegível; envie outra foto». A pessoa candidata verá este texto.';
