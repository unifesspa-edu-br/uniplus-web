import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type ApiResult, janelaDaPagina, withVendorMime } from '@uniplus/shared-core/http';
import { type Observable } from 'rxjs';
import type {
  FiltroDaApuracao,
  IdentificadorDaInscricaoDto,
  LocalDaApuracao,
} from './apuracao-da-homologacao.contrato';
import { paramsDaApuracao, rotaDaApuracao } from './apuracao-da-homologacao.request';
import { INSCRICOES_POR_PEDIDO } from './limite-do-pedido';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class IdentificadoresDaApuracaoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  listar(
    local: LocalDaApuracao,
    filtro: FiltroDaApuracao,
    cursor?: string,
  ): Observable<ApiResult<readonly IdentificadorDaInscricaoDto[]>> {
    return this.http.get<ApiResult<readonly IdentificadorDaInscricaoDto[]>>(
      `${rotaDaApuracao(this.basePath, local)}/identificadores`,
      {
        params: janelaDaPagina(paramsDaApuracao(filtro), { cursor }, INSCRICOES_POR_PEDIDO),
        context: withVendorMime('identificador-da-inscricao-na-apuracao', 1),
      },
    );
  }
}
