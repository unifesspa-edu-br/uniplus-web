import { HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { apiFailure, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type PublicarProcessoSeletivoRequest,
} from '@uniplus/shared-data/selecao';
import { map, of, tap, type Observable } from 'rxjs';
import { deveRotacionarIdempotencyKey } from '@uniplus/shared-core/idempotency';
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

type EnvioPendente = {
  id: string;
  pedido: PublicarProcessoSeletivoRequest;
  etag: string;
  contexto: HttpContext;
};

@Injectable()
export class OperacoesDePublicacaoDoRascunho implements OperacoesDePublicacao {
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly leitura = inject(RascunhoAbertoService);
  private envioPendente: EnvioPendente | null = null;
  private geracao = 0;
  private pedidoEstrutural = 0;
  private pedidoLegal = 0;
  readonly envioAceito = signal(false);
  readonly falhaEstrutural = signal<ProblemDetails | null>(null);
  readonly falhaLegal = signal<ProblemDetails | null>(null);
  readonly falhaDaPublicacao = signal<ProblemDetails | null>(null);

  obterConformidade(id: string) {
    const estado = this.leitura.estado();
    const pedido = ++this.pedidoEstrutural;
    return this.api.obterConformidade(id).pipe(
      tap((resultado) => {
        if (pedido !== this.pedidoEstrutural || !this.estaAberto(id, estado)) return;
        this.leitura.conferirRevisao(resultado.headers.get('X-Revisao-Do-Rascunho'));
        this.falhaEstrutural.set(resultado.ok ? null : resultado.problem);
      }),
    );
  }

  obterConformidadeLegal(id: string, dataReferencia?: string) {
    const estado = this.leitura.estado();
    const pedido = ++this.pedidoLegal;
    return this.api.obterConformidadeLegal(id, dataReferencia).pipe(
      tap((resultado) => {
        if (pedido !== this.pedidoLegal || !this.estaAberto(id, estado)) return;
        this.leitura.conferirRevisao(resultado.headers.get('X-Revisao-Do-Rascunho'));
        this.falhaLegal.set(resultado.ok ? null : resultado.problem);
      }),
    );
  }

  private estaAberto(id: string, estado: ReturnType<RascunhoAbertoService['estado']>): boolean {
    return (
      estado.tipo === 'aberto' &&
      this.leitura.estado() === estado &&
      this.leitura.idDoRascunho() === id
    );
  }

  private registrarResposta(resultado: ApiResult<unknown>): void {
    this.falhaDaPublicacao.set(resultado.ok ? null : resultado.problem);
    if (!resultado.ok && resultado.status === 412) this.leitura.revisaoDivergente.set(true);
  }

  pedidoPendente(): PublicarProcessoSeletivoRequest | undefined {
    return this.envioPendente?.pedido;
  }

  limparPublicacao(): void {
    this.geracao += 1;
    this.envioPendente = null;
    this.envioAceito.set(false);
    this.falhaDaPublicacao.set(null);
  }

  publicar(id: string, pedido: PublicarProcessoSeletivoRequest, contexto: HttpContext) {
    if (this.envioPendente && this.envioPendente.id !== id) this.limparPublicacao();
    if (this.envioAceito()) return of(recusaPorRascunhoDesatualizado());
    if (this.envioPendente) return this.enviar(this.envioPendente);
    return this.iniciarEnvio(id, pedido, contexto);
  }

  private iniciarEnvio(id: string, pedido: PublicarProcessoSeletivoRequest, contexto: HttpContext) {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'aberto' || !estado.etag || this.leitura.revisaoDivergente()) {
      return of(recusaPorRascunhoDesatualizado());
    }
    return this.enviar({ id, pedido: structuredClone(pedido), etag: estado.etag, contexto });
  }

  private enviar(envio: EnvioPendente): Observable<ApiResult<void>> {
    const geracao = this.geracao;
    return this.api.publicar(envio.id, envio.pedido, envio.etag, envio.contexto).pipe(
      tap((resultado) => {
        if (geracao === this.geracao) this.registrarEnvio(envio, resultado);
      }),
      map(
        (resultado): ApiResult<void> =>
          resultado.ok ? { ...resultado, data: undefined } : resultado,
      ),
    );
  }

  private registrarEnvio(envio: EnvioPendente, resultado: ApiResult<unknown>): void {
    this.registrarResposta(resultado);
    this.envioAceito.set(resultado.ok);
    this.envioPendente =
      !resultado.ok && !deveRotacionarIdempotencyKey(resultado.problem) ? envio : null;
  }
}
