import { HttpContext } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  PublicacaoDoProcessoApi,
  type ConformidadeLegalProcessoSeletivoDto,
  type ConformidadeProcessoSeletivoDto,
  type PublicarProcessoSeletivoRequest,
} from '@uniplus/shared-data/selecao';
import type { Observable } from 'rxjs';

export interface OperacoesDePublicacao {
  obterConformidade(id: string): Observable<ApiResult<ConformidadeProcessoSeletivoDto>>;
  obterConformidadeLegal(
    id: string,
    dataReferencia?: string,
  ): Observable<ApiResult<ConformidadeLegalProcessoSeletivoDto>>;
  publicar(
    id: string,
    pedido: PublicarProcessoSeletivoRequest,
    contexto: HttpContext,
  ): Observable<ApiResult<void>>;
}

export const OPERACOES_DE_PUBLICACAO = new InjectionToken<OperacoesDePublicacao>(
  'OperacoesDePublicacao',
  { providedIn: 'root', factory: () => inject(PublicacaoDoProcessoApi) },
);
