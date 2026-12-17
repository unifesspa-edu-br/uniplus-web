import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { CapacidadesNaBancaDto } from './capacidades-na-banca.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/**
 * Cliente da consulta do que a pessoa pode fazer no processo pelas bancas em que está designada.
 * A consulta não registra acesso e não vale como decisão: cada ato confere o acesso de novo.
 */
@Injectable({ providedIn: 'root' })
export class CapacidadesNaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /**
   * GET `…/processos-seletivos/{id}/capacidades-na-banca` — cinco indicações, todas falsas quando a
   * pessoa não tem designação. O contexto opcional leva a marca de quem mostra a recusa de
   * permissão na própria tela.
   */
  obter(processoId: string, contexto?: HttpContext): Observable<ApiResult<CapacidadesNaBancaDto>> {
    return this.http.get<ApiResult<CapacidadesNaBancaDto>>(
      this.rotas.doProcesso(processoId, 'capacidades-na-banca'),
      { context: withVendorMime('capacidades-na-banca', 1, contexto) },
    );
  }
}
