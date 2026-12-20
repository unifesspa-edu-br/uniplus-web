import type { RazaoDaIndisponibilidade } from './primeiro-motivo-ativo';

export function razaoDaEdicaoParada(
  parada: () => boolean,
  idDoMotivo: () => string | null,
): RazaoDaIndisponibilidade<string | null> {
  // O motivo é lido ao decidir porque pode mudar depois da criação da lista.
  return {
    ativa: parada,
    get valor() {
      return idDoMotivo();
    },
  };
}
