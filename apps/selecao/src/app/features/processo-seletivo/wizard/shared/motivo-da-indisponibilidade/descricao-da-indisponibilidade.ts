import type { ParadaDaEdicaoDoPasso } from './parada-da-edicao-do-passo';

export function descricaoDaIndisponibilidade(
  parada: ParadaDaEdicaoDoPasso,
  limite: string | null,
): string | null {
  return parada.idDoMotivo() ?? limite;
}
