import { HttpParams, HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, withVendorMime, type JanelaDaPagina } from '@uniplus/shared-core/http';
import type { FiltroDaApuracao, LocalDaApuracao } from './apuracao-da-homologacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function apuracaoDaHomologacaoRequest(
  basePath: string,
  local: LocalDaApuracao,
  filtro: FiltroDaApuracao,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDaApuracao(basePath, local),
    params: janelaDaPagina(paramsDaApuracao(filtro), pagina).set('include_total', true),
    context: withVendorMime('inscricao-do-processo', 1),
  };
}

export function rotaDaApuracao(basePath: string, local: LocalDaApuracao): string {
  return rotasDoProcesso(basePath).doProcesso(
    local.processoId,
    'fases',
    local.faseId,
    'bancas',
    local.bancaId,
    'apuracao-da-homologacao',
  );
}

export function paramsDaApuracao(filtro: FiltroDaApuracao): HttpParams {
  let params = new HttpParams();
  if (filtro.sugestao !== 'todas') params = params.set('sugestao', filtro.sugestao);
  if (filtro.situacaoDoParecer !== 'todas') {
    params = params.set('situacaoDoParecer', filtro.situacaoDoParecer);
  }
  const numero = filtro.numeroDaInscricao?.trim();
  return numero ? params.set('numeroDaInscricao', numero) : params;
}
