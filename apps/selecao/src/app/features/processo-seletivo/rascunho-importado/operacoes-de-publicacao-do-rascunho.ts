import { HttpContext, HttpHeaders } from '@angular/common/http';
import { computed, Injectable, inject, signal } from '@angular/core';
import { apiFailure, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type PublicarProcessoSeletivoRequest,
} from '@uniplus/shared-data/selecao';
import { map, of, tap, type Observable } from 'rxjs';
import { publicacaoSemRespostaConclusiva } from '../wizard/shared/publicacao-sem-resposta';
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

function semConteudo(resultado: ApiResult<unknown>): ApiResult<void> {
  return resultado.ok ? { ...resultado, data: undefined } : resultado;
}

type EnvioGuardado = { readonly pedido: PublicarProcessoSeletivoRequest; readonly etag: string };
export type EnvioDaPublicacao =
  | { readonly tipo: 'nao-enviada' }
  | (EnvioGuardado & { readonly tipo: 'enviando' | 'repetindo' })
  | (EnvioGuardado & { readonly tipo: 'sem-resposta'; readonly problema: ProblemDetails })
  | { readonly tipo: 'recusada'; readonly problema: ProblemDetails }
  | { readonly tipo: 'aceita' };

@Injectable()
export class OperacoesDePublicacaoDoRascunho implements OperacoesDePublicacao {
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly leitura = inject(RascunhoAbertoService);
  private pedidoEstrutural = 0;
  private pedidoLegal = 0;
  private readonly estadoDoEnvio = signal<EnvioDaPublicacao>({ tipo: 'nao-enviada' });
  readonly envio = this.estadoDoEnvio.asReadonly();
  readonly aguardaConfirmacao = computed(() =>
    ['enviando', 'repetindo', 'sem-resposta', 'aceita'].includes(this.envio().tipo),
  );
  readonly problemaDaPublicacao = computed(() => {
    const envio = this.envio();
    return envio.tipo === 'recusada' || envio.tipo === 'sem-resposta' ? envio.problema : null;
  });
  readonly falhaEstrutural = signal<ProblemDetails | null>(null);
  readonly falhaLegal = signal<ProblemDetails | null>(null);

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

  esquecerEnvio(): void {
    this.estadoDoEnvio.set({ tipo: 'nao-enviada' });
  }

  publicar(id: string, pedido: PublicarProcessoSeletivoRequest, contexto: HttpContext) {
    const anterior = this.envio();
    if (anterior.tipo === 'aceita') return of(recusaPorRascunhoDesatualizado());
    if (anterior.tipo === 'sem-resposta' && anterior.pedido === pedido) {
      return this.enviar(id, { tipo: 'repetindo', pedido, etag: anterior.etag }, contexto);
    }
    return this.iniciarEnvio(id, pedido, contexto);
  }

  private iniciarEnvio(id: string, pedido: PublicarProcessoSeletivoRequest, contexto: HttpContext) {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'aberto' || !estado.etag || this.leitura.revisaoDivergente()) {
      return of(recusaPorRascunhoDesatualizado());
    }
    return this.enviar(
      id,
      { tipo: 'enviando', pedido: structuredClone(pedido), etag: estado.etag },
      contexto,
    );
  }

  private enviar(
    id: string,
    envio: EnvioGuardado & { tipo: 'enviando' | 'repetindo' },
    contexto: HttpContext,
  ): Observable<ApiResult<void>> {
    this.estadoDoEnvio.set(envio);
    return this.api.publicar(id, envio.pedido, envio.etag, contexto).pipe(
      tap((resultado) => {
        if (this.envio() === envio) this.registrarEnvio(envio, resultado);
      }),
      map(semConteudo),
    );
  }

  private registrarEnvio(envio: EnvioGuardado, resultado: ApiResult<unknown>): void {
    if (resultado.ok) return this.estadoDoEnvio.set({ tipo: 'aceita' });
    const problema = resultado.problem;
    if (resultado.status === 412) this.leitura.revisaoDivergente.set(true);
    this.estadoDoEnvio.set(
      publicacaoSemRespostaConclusiva(problema)
        ? { ...envio, tipo: 'sem-resposta', problema }
        : { tipo: 'recusada', problema },
    );
  }
}
