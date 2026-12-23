import { HttpClient, HttpHeaders, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { withVendorMime, type ApiResult } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import type {
  DevolucaoRegistradaDto,
  ParecerRegistradoDto,
  PedidoDeDevolucaoDto,
  PedidoDeParecerDto,
} from './parecer-da-banca.contrato';
import { SELECAO_BASE_PATH } from './tokens';

/** O corpo de um comando e a versão do cadastro que a pessoa estava vendo ao montá-lo. */
export interface ComandoSobreOCadastro<T> {
  readonly pedido: T;
  readonly etag: string;
}

interface Comando<T> extends ComandoSobreOCadastro<T> {
  readonly rota: 'pareceres' | 'devolucoes';
  readonly recurso: string;
}

@Injectable({ providedIn: 'root' })
export class ParecerDaBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** O `contexto` leva a chave de idempotência do envio. */
  registrar(
    local: LocalDaBancaDeAvaliacao,
    avaliacaoId: string,
    comando: ComandoSobreOCadastro<PedidoDeParecerDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<ParecerRegistradoDto>> {
    const destino = { ...comando, rota: 'pareceres', recurso: 'parecer-da-banca' } as const;
    return this.enviar(this.urlDo(local, avaliacaoId, destino.rota), destino, contexto);
  }

  /** Devolve o cadastro concluído para nova análise; só quem conduz a banca. */
  devolver(
    local: LocalDaBancaDeAvaliacao,
    avaliacaoId: string,
    comando: ComandoSobreOCadastro<PedidoDeDevolucaoDto>,
    contexto: HttpContext,
  ): Observable<ApiResult<DevolucaoRegistradaDto>> {
    const destino = { ...comando, rota: 'devolucoes', recurso: 'devolucao-da-avaliacao' } as const;
    return this.enviar(this.urlDo(local, avaliacaoId, destino.rota), destino, contexto);
  }

  private urlDo(local: LocalDaBancaDeAvaliacao, avaliacaoId: string, rota: string): string {
    return rotaDaBancaDeAvaliacao(this.basePath, local, 'avaliacoes', avaliacaoId, rota);
  }

  private enviar<T, R>(
    url: string,
    comando: Comando<T>,
    contexto: HttpContext,
  ): Observable<ApiResult<R>> {
    return this.http.post<ApiResult<R>>(url, comando.pedido, {
      context: withVendorMime(comando.recurso, 1, contexto),
      headers: new HttpHeaders({ 'If-Match': comando.etag }),
    });
  }
}
