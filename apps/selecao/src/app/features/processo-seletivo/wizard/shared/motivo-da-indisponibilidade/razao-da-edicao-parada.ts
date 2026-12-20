import type { RazaoDaIndisponibilidade } from './primeiro-motivo-ativo';

/** O motivo é lido ao decidir porque pode mudar depois da criação da lista. */
export function razaoDaEdicaoParada(
  parada: () => boolean,
  idDoMotivo: () => string | null,
): RazaoDaIndisponibilidade<string | null> {
  return {
    ativa: parada,
    get valor() {
      return idDoMotivo();
    },
  };
}
