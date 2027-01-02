import type { HttpResourceRequest } from '@angular/common/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { contextoDaLeitura, rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

/** As pré-análises da pessoa convocada no cadastro. A API registra o acesso a cada leitura. */
export function preAnalisesDoConvocadoRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  avaliacaoId: string,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'avaliacoes', avaliacaoId, 'pre-analises'),
    context: contextoDaLeitura('pre-analise-do-convocado'),
  };
}
