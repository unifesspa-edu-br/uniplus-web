import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, withVendorMime, type JanelaDaPagina } from '@uniplus/shared-core/http';
import type { LocalDaDecisao } from './decisoes-da-homologacao.contrato';
import type { ConsultaDosPareceres } from './pareceres-da-classificacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function rotaDosPareceresDaClassificacao(basePath: string, local: LocalDaDecisao): string {
  return rotasDoProcesso(basePath).doProcesso(
    local.processoId,
    'fases',
    local.faseId,
    'bancas',
    local.bancaId,
    'pareceres-da-classificacao',
  );
}

/** Um registro por resultado da classificação da fase, com o cálculo e os totais. */
export function situacaoDosPareceresRequest(
  basePath: string,
  local: LocalDaDecisao,
): HttpResourceRequest {
  return {
    url: `${rotaDosPareceresDaClassificacao(basePath, local)}/situacao`,
    context: withVendorMime('situacao-dos-pareceres-da-classificacao', 1),
  };
}

/** As inscrições de um cálculo, em ordem de número, com o parecer de cada uma. */
export function pareceresDaClassificacaoRequest(
  basePath: string,
  local: LocalDaDecisao,
  consulta: ConsultaDosPareceres,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDosPareceresDaClassificacao(basePath, local),
    params: janelaDaPagina(paramsDosPareceres(consulta), pagina).set('include_total', true),
    context: withVendorMime('inscricao-com-parecer-da-classificacao', 1),
  };
}

/** Uma inscrição, com o texto complementar do parecer; a API registra o acesso a cada leitura. */
export function parecerDaInscricaoRequest(
  basePath: string,
  local: LocalDaDecisao,
  calculoId: string,
  inscricaoId: string,
): HttpResourceRequest {
  return {
    url: `${rotaDosPareceresDaClassificacao(basePath, local)}/${encodeURIComponent(inscricaoId)}`,
    params: new HttpParams().set('calculoId', calculoId),
    context: withVendorMime('parecer-da-classificacao', 1),
  };
}

export function paramsDosPareceres({ calculoId, filtro }: ConsultaDosPareceres): HttpParams {
  return Object.entries(filtro).reduce(
    (params, [nome, valor]) => (valor === null ? params : params.set(nome, valor)),
    new HttpParams().set('calculoId', calculoId),
  );
}
