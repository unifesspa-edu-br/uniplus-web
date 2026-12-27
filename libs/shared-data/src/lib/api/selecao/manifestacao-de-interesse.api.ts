import { HttpClient, HttpContext, HttpParams, HttpResourceRequest } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResult,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';
import type {
  ComprovanteDaManifestacaoDto,
  DefinirPrazoDaManifestacaoRequest,
  ManifestarInteresseRequest,
} from './manifestacao-de-interesse.contrato';

export {
  ManifestacaoDeInteresseCodigo,
  SituacaoDaChamadaDoCandidatoCodigo,
  SituacaoSemChamadaComPrazoCodigo,
} from './schema';
export type * from './manifestacao-de-interesse.contrato';

export interface LocalDaManifestacao {
  readonly processoSeletivoId: string;
  readonly faseId: string;
  readonly numeroDaChamada: number;
}

export function manifestacaoDaFaseRequest(
  basePath: string,
  processoId: string,
  faseId: string,
): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(
      processoId,
      'fases',
      faseId,
      'manifestacao-de-interesse',
    ),
    context: withVendorMime('manifestacao-de-interesse-da-fase', 1),
  };
}

function rotaDaChamada(basePath: string, local: LocalDaManifestacao, recurso: string): string {
  return rotasDoProcesso(basePath).doProcesso(
    local.processoSeletivoId,
    'fases',
    local.faseId,
    'chamadas',
    String(local.numeroDaChamada),
    recurso,
  );
}

export function prazoDaManifestacaoRequest(
  basePath: string,
  local: LocalDaManifestacao,
): HttpResourceRequest {
  return {
    url: rotaDaChamada(basePath, local, 'prazo-da-manifestacao'),
    context: withVendorMime('prazo-da-manifestacao-de-interesse', 1),
  };
}

export function manifestacoesDaChamadaRequest(
  basePath: string,
  local: LocalDaManifestacao,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDaChamada(basePath, local, 'manifestacoes-de-interesse'),
    params: janelaDaPagina(new HttpParams(), pagina),
    context: withVendorMime('manifestacao-de-interesse-da-chamada', 1),
  };
}

/** A API acha a inscrição enviada pela conta de quem consulta. */
export function manifestacaoDoCandidatoRequest(
  basePath: string,
  processoSeletivoId: string,
): HttpResourceRequest {
  return {
    url: rotaDoCandidato(basePath, processoSeletivoId),
    context: withVendorMime('manifestacao-de-interesse-do-candidato', 1),
  };
}

function rotaDoCandidato(basePath: string, processoSeletivoId: string): string {
  return rotasDoProcesso(basePath).doProcesso(
    processoSeletivoId,
    'inscricao',
    'manifestacao-de-interesse',
  );
}

@Injectable({ providedIn: 'root' })
export class ManifestacoesDeInteresseApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  definirPrazo(
    local: LocalDaManifestacao,
    prazo: DefinirPrazoDaManifestacaoRequest,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(
      rotaDaChamada(this.basePath, local, 'prazo-da-manifestacao'),
      prazo,
      { headers: { Accept: 'application/json' }, context },
    );
  }

  /** Repetir o pedido devolve o mesmo comprovante, e por isso ele não leva `Idempotency-Key`. */
  manifestar(
    processoSeletivoId: string,
    pedido: ManifestarInteresseRequest,
  ): Observable<ApiResult<ComprovanteDaManifestacaoDto>> {
    return this.http.post<ApiResult<ComprovanteDaManifestacaoDto>>(
      rotaDoCandidato(this.basePath, processoSeletivoId),
      pedido,
      { context: withVendorMime('comprovante-da-manifestacao-de-interesse', 1) },
    );
  }
}
