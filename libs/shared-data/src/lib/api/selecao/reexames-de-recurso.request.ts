import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, type JanelaDaPagina } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { contextoDaLeitura, rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

export const COLECAO_DOS_REEXAMES = 'reexames-de-recurso';

/** Os reexames que a banca examina, paginados por cursor. */
export function reexamesDaBancaRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, COLECAO_DOS_REEXAMES),
    params: janelaDaPagina(new HttpParams(), pagina).set('include_total', true),
    context: contextoDaLeitura('reexame-de-recurso-da-banca'),
  };
}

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
