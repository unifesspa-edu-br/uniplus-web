import { HttpResourceRequest } from '@angular/common/http';
import { Signal, computed, linkedSignal } from '@angular/core';
import {
  STATUS_HTTP,
  extractNextCursor,
  extractPrevCursor,
  useApiResource,
  useCursorObsoletoRecovery,
  type ApiResult,
  type Cursor,
  type CursorPagina,
  type JanelaDaPagina,
  type UseApiResourceRef,
} from '@uniplus/shared-core/http';
import { acompanharLeituraDaTela, type LeituraDaTela } from './leitura-da-tela';

export const ITENS_POR_PAGINA = 50;

interface Pagina<T> {
  readonly lida: boolean;
  readonly itens: readonly T[];
  readonly anterior: Cursor | null;
  readonly proximo: Cursor | null;
}

interface FonteDaPagina<T> {
  readonly chave: string | null;
  readonly resultado: ApiResult<readonly T[]> | undefined;
}

export interface EntradaDaLeituraPorCursor {
  /** Identifica a lista; ao mudar, a leitura recomeça da primeira página. `null` não lê. */
  readonly chave: Signal<string | null>;
  readonly pedido: (pagina: JanelaDaPagina) => HttpResourceRequest;
  readonly destino: () => HTMLElement | null | undefined;
}

const SEM_PAGINA: Pagina<never> = { lida: false, itens: [], anterior: null, proximo: null };

function paginaDe<T>(resultado: Extract<ApiResult<readonly T[]>, { ok: true }>): Pagina<T> {
  const link = resultado.headers?.get('Link') ?? null;
  return {
    lida: true,
    itens: resultado.data,
    anterior: extractPrevCursor(link),
    proximo: extractNextCursor(link),
  };
}

const RECUSAS_DE_ACESSO: readonly number[] = [
  STATUS_HTTP.SEM_PERMISSAO,
  STATUS_HTTP.NAO_ENCONTRADO,
];

function acessoRecusado<T>(resultado: ApiResult<readonly T[]> | undefined): boolean {
  return resultado?.ok === false && RECUSAS_DE_ACESSO.includes(resultado.problem.status);
}

/**
 * A página em tela fica enquanto a seguinte não chega, e também quando ela falha. Não fica quando a
 * API nega o acesso: o que já se leu sai da tela.
 */
function paginaRetida<T>(pagina: Signal<FonteDaPagina<T>>): Signal<Pagina<T>> {
  return linkedSignal<FonteDaPagina<T>, Pagina<T>>({
    source: pagina,
    computation: ({ chave, resultado }, anterior) => {
      if (resultado?.ok) return paginaDe(resultado);
      if (acessoRecusado(resultado)) return SEM_PAGINA;
      return anterior?.source.chave === chave ? anterior.value : SEM_PAGINA;
    },
  });
}

/** Lista lida por cursor (ADR-0026). Criar em contexto de injeção. */
export class LeituraPorCursor<T> {
  private readonly pagina = linkedSignal<string | null, CursorPagina | undefined>({
    source: () => this.entrada.chave(),
    computation: () => undefined,
  });
  /** A lista voltou à primeira página porque o cursor deixou de valer. */
  readonly recomecou = linkedSignal({
    source: () => this.entrada.chave(),
    computation: () => false,
  });
  private readonly recurso: UseApiResourceRef<readonly T[]> = useApiResource<readonly T[]>(() =>
    this.pedidoDaPagina(),
  );
  private readonly retida = paginaRetida<T>(
    computed(() => ({ chave: this.entrada.chave(), resultado: this.recurso.value() })),
  );

  readonly leitura: LeituraDaTela;
  readonly lida = computed(() => this.retida().lida);
  readonly itens = computed(() => this.retida().itens);
  readonly temAnterior = computed(() => this.retida().anterior !== null);
  readonly temProxima = computed(() => this.retida().proximo !== null);
  readonly carregando = this.recurso.isLoading;

  constructor(private readonly entrada: EntradaDaLeituraPorCursor) {
    this.leitura = acompanharLeituraDaTela(this.recurso, entrada.destino);
    useCursorObsoletoRecovery({
      problem: this.recurso.problem,
      pagina: this.pagina,
      reiniciarPagina: () => this.pagina.set(undefined),
      aoRecuperar: () => this.recomecou.set(true),
    });
  }

  avancar(): void {
    this.irPara(this.retida().proximo, 'next');
  }

  voltar(): void {
    this.irPara(this.retida().anterior, 'prev');
  }

  private irPara(cursor: Cursor | null, direction: 'next' | 'prev'): void {
    if (cursor === null) return;
    this.recomecou.set(false);
    this.pagina.set({ cursor, direction });
  }

  private pedidoDaPagina(): HttpResourceRequest | undefined {
    if (this.entrada.chave() === null) return undefined;
    const pagina = this.pagina();
    return this.entrada.pedido(pagina ?? { limit: ITENS_POR_PAGINA });
  }
}
