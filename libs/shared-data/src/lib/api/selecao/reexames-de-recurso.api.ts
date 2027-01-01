import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
  type ApiResult,
} from '@uniplus/shared-core/http';
import type { FormaDeEntregaDoArquivo } from './cadastro-aberto.contrato';
import type { LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotaDaBancaDeAvaliacao } from './cadastros-da-banca.request';
import type { AcessoArquivoDoCandidatoDto } from './inscricoes.contrato';
import { COLECAO_DOS_REEXAMES } from './reexames-de-recurso.request';
import { SELECAO_BASE_PATH } from './tokens';

export interface PedidoDeAcessoAoArquivoReenviado {
  readonly recursoId: string;
  readonly arquivoId: string;
  readonly forma: FormaDeEntregaDoArquivo;
}

/** Arquivos reenviados no recurso, com o acesso registrado a cada pedido. */
@Injectable({ providedIn: 'root' })
export class ReexamesDeRecursoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** O endereço de curta validade de um arquivo reenviado; a API registra cada abertura. */
  obterAcessoAoArquivo(
    local: LocalDaBancaDeAvaliacao,
    { recursoId, arquivoId, forma }: PedidoDeAcessoAoArquivoReenviado,
  ): Observable<ApiResult<AcessoArquivoDoCandidatoDto>> {
    const url = this.rota(local, recursoId, 'arquivos', arquivoId, 'acesso');
    return this.http.get<ApiResult<AcessoArquivoDoCandidatoDto>>(url, {
      params: new HttpParams().set('forma', forma),
      context: withVendorMime(
        'acesso-arquivo-da-avaliacao',
        1,
        comRecusaDePermissaoTratadaNaChamada(),
      ),
    });
  }

  private rota(local: LocalDaBancaDeAvaliacao, ...segmentos: readonly string[]): string {
    return rotaDaBancaDeAvaliacao(this.basePath, local, COLECAO_DOS_REEXAMES, ...segmentos);
  }
}
