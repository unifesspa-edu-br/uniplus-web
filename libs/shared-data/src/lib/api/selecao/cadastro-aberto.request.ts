import type { HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

/** O cadastro aberto; o `ETag` da resposta é o que os comandos sobre ele mandam em `If-Match`. */
export function cadastroAbertoRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  avaliacaoId: string,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'avaliacoes', avaliacaoId),
    context: withVendorMime('cadastro-da-banca-aberto', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}
