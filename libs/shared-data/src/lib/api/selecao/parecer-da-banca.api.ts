import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  enviarComandoSobreOCadastro,
  type ComandoSobreOCadastro,
  type DestinoDoComando,
} from './comando-sobre-o-cadastro';
import type { ParecerRegistradoDto, PedidoDeParecerDto } from './parecer-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const PARECER: DestinoDoComando = { rota: 'pareceres', resposta: 'parecer-da-banca' };

@Injectable({ providedIn: 'root' })
export class ParecerDaBancaApi {
  private readonly cliente = { http: inject(HttpClient), basePath: inject(SELECAO_BASE_PATH) };

  /** O `contexto` leva a chave de idempotência do envio. */
  registrar(
    comando: ComandoSobreOCadastro<PedidoDeParecerDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<ParecerRegistradoDto>> {
    return enviarComandoSobreOCadastro(this.cliente, comando, PARECER, contexto);
  }
}
