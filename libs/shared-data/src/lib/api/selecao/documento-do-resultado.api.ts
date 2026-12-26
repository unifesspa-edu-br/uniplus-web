import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { ImpedimentosDaPublicacaoDto } from './documento-do-resultado.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** O item do edital que decide a classificação. */
export interface ItemDoResultado {
  readonly processoSeletivoId: string;
  readonly produtoId: string;
}

/** Cliente do que impede publicar o resultado calculado. */
@Injectable({ providedIn: 'root' })
export class DocumentoDoResultadoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /** Leitura demorada, que relê as inscrições: só ao abrir a tela ou a pedido da pessoa. */
  consultarImpedimentos(item: ItemDoResultado): Observable<ApiResult<ImpedimentosDaPublicacaoDto>> {
    const { processoSeletivoId, produtoId } = item;
    return this.http.get<ApiResult<ImpedimentosDaPublicacaoDto>>(
      this.rotas.doProcesso(
        processoSeletivoId,
        'produtos-previstos',
        produtoId,
        'impedimentos-da-publicacao',
      ),
      { context: withVendorMime('impedimentos-da-publicacao-do-resultado', 1) },
    );
  }
}
