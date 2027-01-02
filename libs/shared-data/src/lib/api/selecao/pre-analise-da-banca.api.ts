import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  enviarComandoSobreOCadastro,
  type ComandoSobreOCadastro,
  type DestinoDoComando,
} from './comando-sobre-o-cadastro';
import type {
  ConclusaoDaPreAnaliseDto,
  PreAnaliseConcluidaDto,
  PreAnaliseReabertaDto,
} from './pre-analise-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const CONCLUSAO: DestinoDoComando = { rota: ['conclusoes'], resposta: 'conclusao-da-pre-analise' };
const REABERTURA: DestinoDoComando = {
  rota: ['reaberturas'],
  resposta: 'reabertura-da-pre-analise',
};

/** Os atos da banca de pré-análise. O `contexto` leva a chave de idempotência do envio. */
@Injectable({ providedIn: 'root' })
export class PreAnaliseDaBancaApi {
  private readonly cliente = { http: inject(HttpClient), basePath: inject(SELECAO_BASE_PATH) };

  concluir(
    comando: ComandoSobreOCadastro<ConclusaoDaPreAnaliseDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseConcluidaDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, CONCLUSAO, contexto);
  }

  reabrir(
    comando: ComandoSobreOCadastro<Record<string, never>>,
    contexto: HttpContext,
  ): Observable<ApiResult<PreAnaliseReabertaDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, REABERTURA, contexto);
  }
}
