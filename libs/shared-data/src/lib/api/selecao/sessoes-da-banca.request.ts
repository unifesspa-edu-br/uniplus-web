import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import {
  comRecusaDePermissaoTratadaNaChamada,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';

/** As sessões da banca, por início; sem a chamada, as de todas. */
export function sessoesDaBancaRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  chamadaId: string | null,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'sessoes'),
    params: janelaDaPagina(filtroDeChamada(chamadaId), pagina),
    context: contextoDaLeitura('sessao-da-banca'),
  };
}

/** As pessoas encaminhadas à banca que ainda não têm sessão; só para quem agenda. */
export function convocacoesSemSessaoRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  chamadaId: string | null,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'convocacoes-sem-sessao'),
    params: janelaDaPagina(filtroDeChamada(chamadaId), pagina),
    context: contextoDaLeitura('convocacao-sem-sessao-da-banca'),
  };
}

function filtroDeChamada(chamadaId: string | null): HttpParams {
  return chamadaId === null ? new HttpParams() : new HttpParams({ fromObject: { chamadaId } });
}

export function resumoDasSessoesDaBancaRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'resumo-das-sessoes'),
    context: contextoDaLeitura('resumo-das-sessoes-da-banca'),
  };
}

/** A recusa por falta de acesso é dita pela própria tela, sem levar a pessoa para outra página. */
function contextoDaLeitura(recurso: string) {
  return withVendorMime(recurso, 1, comRecusaDePermissaoTratadaNaChamada());
}
