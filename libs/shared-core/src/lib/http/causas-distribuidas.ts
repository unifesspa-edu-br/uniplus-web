import type { CausaDeCampo } from './causas-do-problema';
import type { ProblemValidationError } from './problem-details';

/** As causas de uma recusa repartidas entre os campos da tela e a mensagem geral. */
export interface CausasDistribuidas<C> {
  readonly porCampo: ReadonlyMap<C, readonly CausaDeCampo[]>;
  readonly gerais: readonly ProblemValidationError[];
}

/**
 * Reparte as causas entre os campos que a tela conhece e a mensagem geral, sem perder nenhuma.
 * `campoDaTela` traduz o campo da API (inclusive o indexado, como `itens[0].id`) no campo da tela;
 * `null` manda a causa à mensagem geral, como as sem campo. A causa repetida (mesmo código e
 * mensagem no mesmo destino) entra uma vez só; a ordem recebida se mantém.
 */
export function distribuirCausas<C>(
  erros: ReadonlyArray<ProblemValidationError> | undefined,
  campoDaTela: (campo: string) => C | null,
): CausasDistribuidas<C> {
  const porCampo = new Map<C, CausaDeCampo[]>();
  const gerais: ProblemValidationError[] = [];
  for (const causa of erros ?? []) {
    const destino = causa.field ? campoDaTela(causa.field) : null;
    if (destino === null) incluirSemRepetir(gerais, causa);
    else incluirSemRepetir(listaDoCampo(porCampo, destino), causa as CausaDeCampo);
  }
  return { porCampo, gerais };
}

function listaDoCampo<C>(porCampo: Map<C, CausaDeCampo[]>, campo: C): CausaDeCampo[] {
  const lista = porCampo.get(campo) ?? [];
  porCampo.set(campo, lista);
  return lista;
}

function incluirSemRepetir<T extends ProblemValidationError>(lista: T[], causa: T): void {
  const repetida = lista.some((c) => c.code === causa.code && c.message === causa.message);
  if (!repetida) lista.push(causa);
}
