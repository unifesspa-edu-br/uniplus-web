import { HttpParams, HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, withVendorMime, type JanelaDaPagina } from '@uniplus/shared-core/http';
import type { ItemDaClassificacao } from './calculos-da-classificacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function rotaDosCalculos(
  basePath: string,
  item: ItemDaClassificacao,
  ...resto: readonly string[]
): string {
  return rotasDoProcesso(basePath).doProcesso(
    item.processoId,
    'produtos-previstos',
    item.produtoId,
    'calculos-da-classificacao',
    ...resto,
  );
}

/** Cálculos registrados de um item, do mais recente para o mais antigo, por cursor. */
export function calculosDaClassificacaoRequest(
  item: ItemDaClassificacao,
  basePath: string,
  pagina: JanelaDaPagina = {},
): HttpResourceRequest {
  return {
    url: rotaDosCalculos(basePath, item),
    params: janelaDaPagina(new HttpParams(), pagina),
    context: withVendorMime('calculo-da-classificacao-do-item', 1),
  };
}

/** Um cálculo, com os totais gerais, por curso e por modalidade. */
export function detalheDoCalculoRequest(
  item: ItemDaClassificacao,
  basePath: string,
  calculoId: string,
): HttpResourceRequest {
  return {
    url: rotaDosCalculos(basePath, item, calculoId),
    context: withVendorMime('detalhe-do-calculo-da-classificacao', 1),
  };
}

/**
 * Se há cálculo e se ele ainda serve. A API pode reler todas as inscrições: a tela pede ao abrir e
 * por botão, nunca em repetição automática.
 */
export function situacaoDaClassificacaoRequest(
  item: ItemDaClassificacao,
  basePath: string,
): HttpResourceRequest {
  return {
    url: rotaDosCalculos(basePath, item, 'situacao'),
    context: withVendorMime('situacao-do-calculo-da-classificacao', 1),
  };
}
