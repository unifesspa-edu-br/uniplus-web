import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { catchError, defaultIfEmpty, defer, of, take } from 'rxjs';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  CLIENT_PROBLEM_CODES,
  comRecusaDePermissaoTratadaNaChamada,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

export const TEXTO_SEM_PERMISSAO_DE_ENVIAR_A_RETIFICACAO =
  'Você pode preencher e conferir esta retificação, mas não enviá-la: o envio exige a permissão de publicar o processo na unidade responsável. O que você preencher não é gravado nem passa para outra pessoa.';
export const TEXTO_PERMISSAO_DE_ENVIAR_NAO_CONFIRMADA =
  'Não foi possível conferir se você pode publicar nesta unidade. Tente de novo antes de enviar.';

export type EstadoDaPermissaoDeEnviarARetificacao =
  | { readonly estado: 'conferindo' | 'pode' | 'semPermissao' }
  | { readonly estado: 'impedido' | 'naoConfirmado'; readonly problema: ProblemDetails };

@Injectable()
export class PermissaoDeEnviarARetificacao {
  private readonly permissoes = inject(PermissoesService);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly pedido = signal<{ id: string; sequencia: number } | null>(null);
  private readonly estadoInterno = signal<EstadoDaPermissaoDeEnviarARetificacao>({
    estado: 'conferindo',
  });
  private sequencia = 0;

  readonly estado = this.estadoInterno.asReadonly();
  readonly podeEnviar = computed(() => this.estado().estado === 'pode');

  constructor() {
    effect((aoLimpar) => {
      const pedido = this.pedido();
      const estadoDasPermissoes = this.permissoes.estado();
      const temPermissao = this.permissoes.tem(PERMISSAO.selecao.processosPublicar);
      if (pedido === null) return;
      untracked(() => {
        const assinatura = this.decidir(pedido, estadoDasPermissoes, temPermissao);
        if (assinatura) aoLimpar(() => assinatura.unsubscribe());
      });
    });
  }

  conferir(processoSeletivoId: string): void {
    this.estadoInterno.set({ estado: 'conferindo' });
    this.pedido.set({ id: processoSeletivoId, sequencia: ++this.sequencia });
  }

  tentarDeNovo(): void {
    const pedido = this.pedido();
    if (pedido === null) return;
    if (this.permissoes.estado() === 'indisponivel') void this.permissoes.recarregar();
    this.conferir(pedido.id);
  }

  private decidir(
    pedido: { id: string; sequencia: number },
    estado: ReturnType<PermissoesService['estado']>,
    temPermissao: boolean,
  ) {
    this.estadoInterno.set({ estado: 'conferindo' });
    if (estado === 'indisponivel') {
      this.estadoInterno.set({ estado: 'naoConfirmado', problema: problemaInesperado() });
    } else if (estado === 'carregada' && !temPermissao) {
      this.estadoInterno.set({ estado: 'semPermissao' });
    } else if (estado === 'carregada') {
      return this.consultar(pedido);
    }
    return null;
  }

  private consultar(pedido: { id: string; sequencia: number }) {
    return this.respostaDaConsulta(pedido.id).subscribe((resposta) => {
      if (pedido.sequencia === this.sequencia) this.estadoInterno.set(desfecho(resposta));
    });
  }

  private respostaDaConsulta(id: string) {
    return defer(() =>
      this.api.listarDocumentosAPublicar(id, undefined, comRecusaDePermissaoTratadaNaChamada()),
    ).pipe(
      take(1),
      defaultIfEmpty(null),
      catchError(() => of(null)),
    );
  }
}

function desfecho(
  resposta: ApiResult<readonly DocumentoAPublicarDto[]> | null,
): EstadoDaPermissaoDeEnviarARetificacao {
  if (resposta === null) return { estado: 'naoConfirmado', problema: problemaInesperado() };
  if (resposta.ok) {
    return resposta.status === 200 && Array.isArray(resposta.data)
      ? { estado: 'pode' }
      : { estado: 'naoConfirmado', problema: problemaInesperado(resposta.status) };
  }
  const { status, problem: problema } = resposta;
  if (problema.code === CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE || status === 0 || status >= 500) {
    return { estado: 'naoConfirmado', problema };
  }
  return status === 404 ? { estado: 'semPermissao' } : { estado: 'impedido', problema };
}

function problemaInesperado(status = 0): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Não foi possível conferir a permissão.',
    status,
    code: CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE,
    traceId: '',
  };
}
