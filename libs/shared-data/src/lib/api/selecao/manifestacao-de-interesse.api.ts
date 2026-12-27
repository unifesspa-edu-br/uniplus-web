import { HttpClient, HttpResourceRequest } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';
import type {
  ComprovanteDaManifestacaoDto,
  ManifestarInteresseRequest,
} from './manifestacao-de-interesse.contrato';

export {
  ManifestacaoDeInteresseCodigo,
  SituacaoDaChamadaDoCandidatoCodigo,
  SituacaoSemChamadaComPrazoCodigo,
} from './schema';
export type * from './manifestacao-de-interesse.contrato';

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
