import type { RazaoDaIndisponibilidade } from './primeiro-motivo-ativo';

/** O motivo é lido na hora da consulta, porque muda depois que a razão é criada. */
export function razaoDaEdicaoParada(
  parada: () => boolean,
  idDoMotivo: () => string | null,
): RazaoDaIndisponibilidade {
  return { ativa: parada, valor: idDoMotivo };
}
