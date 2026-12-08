import { HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { apiFailure, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type PublicarProcessoSeletivoRequest,
} from '@uniplus/shared-data/selecao';
import { map, of, tap, type Observable } from 'rxjs';
import type { OperacoesDePublicacao } from '../wizard/passos/revisao/operacoes-de-publicacao';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { MENSAGEM_DE_RASCUNHO_DESATUALIZADO } from './mensagem-de-rascunho-desatualizado';

function recusaPorRascunhoDesatualizado(): ApiResult<void> {
  return apiFailure(
    {
      type: 'about:blank',
      title: MENSAGEM_DE_RASCUNHO_DESATUALIZADO,
      code: '',
      traceId: '',
      status: 412,
    },
    412,
    new HttpHeaders(),
  );
}

@Injectable()
export class OperacoesDePublicacaoDoRascunho implements OperacoesDePublicacao {
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly leitura = inject(RascunhoAbertoService);
  readonly falhaEstrutural = signal<ProblemDetails | null>(null);
  readonly falhaLegal = signal<ProblemDetails | null>(null);
  readonly falhaDaPublicacao = signal<ProblemDetails | null>(null);

  obterConformidade(id: string) {
    return this.conferir(id, this.api.obterConformidade(id)).pipe(
      tap((resultado) => {
        if (this.estaAberto(id)) this.falhaEstrutural.set(resultado.ok ? null : resultado.problem);
      }),
    );
  }

  obterConformidadeLegal(id: string, dataReferencia?: string) {
    return this.conferir(id, this.api.obterConformidadeLegal(id, dataReferencia)).pipe(
      tap((resultado) => {
        if (this.estaAberto(id)) this.falhaLegal.set(resultado.ok ? null : resultado.problem);
      }),
    );
  }

  private estaAberto(id: string): boolean {
    return this.leitura.estado().tipo === 'aberto' && this.leitura.idDoRascunho() === id;
  }

  private conferir<T>(id: string, resposta: Observable<ApiResult<T>>): Observable<ApiResult<T>> {
    return resposta.pipe(
      tap((resultado) => {
        if (this.estaAberto(id)) {
          this.leitura.conferirRevisao(resultado.headers.get('X-Revisao-Do-Rascunho'));
        }
      }),
    );
  }

  private registrarResposta(resultado: ApiResult<unknown>): void {
    this.falhaDaPublicacao.set(resultado.ok ? null : resultado.problem);
    if (!resultado.ok && resultado.status === 412) this.leitura.revisaoDivergente.set(true);
  }

  publicar(id: string, pedido: PublicarProcessoSeletivoRequest, contexto: HttpContext) {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'aberto' || estado.etag === null || this.leitura.revisaoDivergente()) {
      return of(recusaPorRascunhoDesatualizado());
    }
    return this.api.publicar(id, pedido, estado.etag, contexto).pipe(
      tap((resultado) => this.registrarResposta(resultado)),
      map(
        (resultado): ApiResult<void> =>
          resultado.ok ? { ...resultado, data: undefined } : resultado,
      ),
    );
  }
}
