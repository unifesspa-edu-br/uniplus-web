import type { RazaoDaIndisponibilidade } from './primeiro-motivo-ativo';

/** O motivo é lido na consulta porque pode mudar depois da criação da lista. */
export function razaoDaEdicaoParada(
  parada: () => boolean,
  idDoMotivo: () => string | null,
): RazaoDaIndisponibilidade {
  return { ativa: parada, valor: idDoMotivo };
}
