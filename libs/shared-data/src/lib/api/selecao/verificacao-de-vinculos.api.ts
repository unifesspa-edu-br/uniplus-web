import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';
import { SELECAO_BASE_PATH } from './tokens';
import type { ResultadoDaVerificacaoDeVinculos } from './verificacao-de-vinculos.contrato';

export interface ChamadaParaVerificar {
  readonly processoSeletivoId: string;
  readonly faseId: string;
  readonly chamadaId: string;
}

@Injectable({ providedIn: 'root' })
export class VerificacaoDeVinculosApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(SELECAO_BASE_PATH);

  verificar(
    chamada: ChamadaParaVerificar,
  ): Observable<ApiResult<ResultadoDaVerificacaoDeVinculos>> {
    const processo = encodeURIComponent(chamada.processoSeletivoId);
    const fase = encodeURIComponent(chamada.faseId);
    const id = encodeURIComponent(chamada.chamadaId);
    const url = `${this.base}/api/selecao/processos-seletivos/${processo}/fases/${fase}/chamadas/${id}/convocacoes/consulta-de-vinculo`;
    return this.http.post<ApiResult<ResultadoDaVerificacaoDeVinculos>>(url, null, {
      context: withVendorMime('consulta-de-vinculo-dos-convocados', 1),
    });
  }
}
