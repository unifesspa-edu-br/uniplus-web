import type { HttpResourceRequest } from '@angular/common/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { contextoDaLeitura, rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

export const COLECAO_DOS_REEXAMES = 'reexames-de-recurso';

/** O reexame aberto de um recurso; a API confere o acesso antes de ler. */
export function reexameAbertoRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  recursoId: string,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, COLECAO_DOS_REEXAMES, recursoId),
    context: contextoDaLeitura('reexame-de-recurso-aberto'),
  };
}
