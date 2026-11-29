import type { CodigoERotulo } from './codigos-do-contrato';

/** Um valor de enumeração como a API o devolve, com rótulo fictício, para montar respostas de teste. */
export function valorDeTeste<C extends string>(codigo: C): CodigoERotulo<C> {
  return { codigo, rotulo: `Rótulo de teste: ${codigo}` };
}
