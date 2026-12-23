import { HttpContext, HttpResourceRequest } from '@angular/common/http';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';
import type { components } from './schema';

export type SituacaoDaImportacaoDasNotasDto =
  components['schemas']['SituacaoDaImportacaoDasNotasDto'];
export type AndamentoDoCalculoDaClassificacaoDto =
  components['schemas']['AndamentoDoCalculoDaClassificacaoDto'];

/** A etapa da nota do ENEM de um processo, cuja importação a presidência da banca confirma. */
export interface EtapaDaImportacao {
  readonly processoSeletivoId: string;
  readonly etapaId: string;
}

export function rotaDasConfirmacoes(
  basePath: string,
  etapa: EtapaDaImportacao,
  ...segmentos: string[]
): string {
  return rotasDoProcesso(basePath).doProcesso(
    etapa.processoSeletivoId,
    'etapas',
    etapa.etapaId,
    'confirmacoes-da-importacao-das-notas',
    ...segmentos,
  );
}

/** A falta de permissão fica na seção, em vez de levar a pessoa à página de acesso negado. */
function lidaNaTela(recurso: string): HttpContext {
  const contexto = new HttpContext().set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
  return withVendorMime(recurso, 1, contexto);
}

/**
 * Resumo, impedimentos, avisos, confirmação e cálculo. A API pode reler todas as inscrições: a
 * tela pede ao abrir, por botão e depois de uma mudança, nunca em repetição automática.
 */
export function situacaoDaImportacaoRequest(
  basePath: string,
  etapa: EtapaDaImportacao,
): HttpResourceRequest {
  return {
    url: rotaDasConfirmacoes(basePath, etapa),
    context: lidaNaTela('situacao-da-importacao-das-notas'),
  };
}

/** Diz só se o cálculo ainda corre: é a única leitura que a tela repete sozinha. */
export function andamentoDoCalculoRequest(
  basePath: string,
  etapa: EtapaDaImportacao,
): HttpResourceRequest {
  return {
    url: rotaDasConfirmacoes(basePath, etapa, 'andamento-do-calculo'),
    context: lidaNaTela('andamento-do-calculo-da-classificacao'),
  };
}
