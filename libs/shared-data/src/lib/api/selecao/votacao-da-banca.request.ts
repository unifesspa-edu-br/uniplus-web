import type { HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

/** A votação de um cadastro; a API registra o acesso a cada leitura. */
export function votacaoDaBancaRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  avaliacaoId: string,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'avaliacoes', avaliacaoId, 'votacao'),
    context: withVendorMime('votacao-da-avaliacao', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}
