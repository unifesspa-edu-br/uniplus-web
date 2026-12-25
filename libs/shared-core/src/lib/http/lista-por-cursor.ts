import { computed, inject, linkedSignal, signal, type Signal } from '@angular/core';
import { type HttpHeaders, type HttpResourceRequest } from '@angular/common/http';
import { type Observable } from 'rxjs';
import { type ApiResult } from './api-result';
import { extractNextCursor, extractPrevCursor, type Cursor } from './pagination';
import { type JanelaDaPagina } from './parametros-de-listagem';
import { ProblemI18nService } from './problem-i18n.service';
import { STATUS_HTTP } from './status-http';
import { useApiConsulta, useApiResource, type UseApiConsultaRef } from './use-api-resource';
import { textoDaFalhaDaLeitura } from './texto-da-falha-da-leitura';
import { useCursorObsoletoRecovery, type CursorPagina } from './use-cursor-obsoleto-recovery';

/** Itens por página iniciais. */
export const LIMITE_INICIAL = 50;

/**
 * Onde a leitura da lista está; `nao-encontrado` (404) e `acesso-negado` (403) são recusas da API,
 * que a tela diz com texto próprio, e não falhas a repetir.
 */
export type SituacaoDaLista =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'nao-encontrado' }
  | { readonly estado: 'acesso-negado' }
  | { readonly estado: 'falha'; readonly mensagem: string }
  | { readonly estado: 'lido' };

interface PaginaLida<T> {
  readonly itens: readonly T[];
  /** Cabeçalhos da resposta desta página, para a tela ler o que for do seu próprio assunto. */
  readonly cabecalhos: HttpHeaders | null;
  readonly total: number | null;
  readonly cursores: { readonly anterior: Cursor | null; readonly proximo: Cursor | null };
}

const SEM_PAGINA: PaginaLida<never> = {
  itens: [],
  cabecalhos: null,
  total: null,
  cursores: { anterior: null, proximo: null },
};

/** A página pedida pelo endereço (GET) ou por um método do cliente (POST que só consulta). */
type EntradaDaLista<T> = { readonly escopo: Signal<string | null> } & (
  | { readonly pedido: (janela: JanelaDaPagina) => HttpResourceRequest | undefined }
  | {
      readonly consulta: (
        janela: JanelaDaPagina,
      ) => Observable<ApiResult<readonly T[]>> | undefined;
    }
);

/** Página corrente e cursores de uma lista paginada pelo cabeçalho `Link`. */
export class ListaPorCursor<T> {
  private readonly problemI18n = inject(ProblemI18nService);
  readonly limite = signal(LIMITE_INICIAL);
  private readonly chave = computed(() => this.entrada.escopo());
  /** Conta os descartes: a página retida só vale na leitura em que foi lida, mesmo que ninguém a tenha lido no intervalo. */
  private readonly descartes = signal(0);
  private readonly chaveDaLeitura = computed(() => {
    const chave = this.chave();
    return chave === null ? null : `${this.descartes()}|${chave}`;
  });
  /** `undefined` é a primeira página: sem cursor, com `limit`. */
  private readonly pagina = linkedSignal<string | null, CursorPagina | undefined>({
    source: this.chave,
    computation: () => undefined,
  });
  /** A leitura em tela foi pedida sem cursor: é a primeira página, aberta pelo começo. */
  readonly lidaSemCursor = computed(() => this.pagina() === undefined);
  /** A lista voltou à primeira página porque o cursor da navegação deixou de valer. */
  readonly recomecou = linkedSignal({ source: this.chave, computation: () => false });

  private readonly lista: UseApiConsultaRef<readonly T[]>;

  private readonly ultimaPagina = linkedSignal<
    {
      readonly chave: string | null;
      readonly resultado: ApiResult<readonly T[]> | undefined;
      readonly primeira: boolean;
      readonly falhou: boolean;
    },
    PaginaLida<T>
  >({
    source: () => ({
      chave: this.chaveDaLeitura(),
      resultado: this.lista.value(),
      primeira: this.pagina() === undefined,
      falhou: this.lista.error() !== undefined,
    }),
    computation: (fonte, anterior) => {
      const retida =
        anterior !== undefined && anterior.source.chave === fonte.chave
          ? anterior.value
          : SEM_PAGINA;
      // Falha na primeira página limpa a lista; a de navegação preserva a página e os cursores.
      if (fonte.falhou || fonte.resultado?.ok === false)
        return fonte.primeira ? SEM_PAGINA : retida;
      if (fonte.resultado === undefined) return retida;
      return paginaDaResposta(fonte.resultado, fonte.primeira, retida.total);
    },
  });

  readonly itens = computed(() => this.ultimaPagina().itens);
  readonly cabecalhos = computed(() => this.ultimaPagina().cabecalhos);
  readonly total = computed(() => this.ultimaPagina().total);
  readonly cursores = computed(() => this.ultimaPagina().cursores);
  readonly carregando = computed(() => this.lista.isLoading());
  /** Uma página seguinte sem linhas não diz que não há nada: as anteriores tinham. */
  readonly ficouSemLinhas = computed(() => this.itens().length === 0 && !this.lidaSemCursor());
  readonly problem = computed(() => this.lista.problem());
  readonly resposta = computed(() => this.lista.value());

  readonly situacao = computed<SituacaoDaLista>(() => {
    const problema = this.lista.problem();
    if (problema?.status === STATUS_HTTP.NAO_ENCONTRADO) return { estado: 'nao-encontrado' };
    if (problema?.status === STATUS_HTTP.SEM_PERMISSAO) return { estado: 'acesso-negado' };
    const falha = textoDaFalhaDaLeitura(this.lista, this.problemI18n);
    if (falha !== null) return { estado: 'falha', mensagem: falha };
    return this.lista.value() === undefined ? { estado: 'lendo' } : { estado: 'lido' };
  });

  constructor(private readonly entrada: EntradaDaLista<T>) {
    this.lista = this.lerAPagina(entrada);
    // O cursor deixou de continuar a consulta: repeti-lo repetiria a recusa, então recomeça.
    useCursorObsoletoRecovery({
      problem: this.lista.problem,
      pagina: this.pagina,
      reiniciarPagina: () => this.pagina.set(undefined),
      aoRecuperar: () => this.recomecou.set(true),
    });
  }

  private lerAPagina(entrada: EntradaDaLista<T>): UseApiConsultaRef<readonly T[]> {
    if ('consulta' in entrada) return useApiConsulta(() => this.daPagina(entrada.consulta));
    return useApiResource<readonly T[]>(() => this.daPagina(entrada.pedido));
  }

  /** `undefined`, sem escopo: nada se pede. */
  private daPagina<R>(ler: (janela: JanelaDaPagina) => R): R | undefined {
    if (this.chave() === null) return undefined;
    const pagina = this.pagina();
    return ler({
      cursor: pagina?.cursor,
      direction: pagina?.direction,
      limit: pagina === undefined ? this.limite() : undefined,
    });
  }

  recomecar(): void {
    this.recomecou.set(false);
    if (this.pagina() === undefined) {
      this.reler();
    } else this.pagina.set(undefined);
  }

  descartar(): void {
    this.descartes.update((n) => n + 1);
    this.recomecou.set(false);
    this.pagina.set(undefined);
  }

  proximaPagina(): void {
    this.navegar(this.cursores().proximo, 'next');
  }

  paginaAnterior(): void {
    this.navegar(this.cursores().anterior, 'prev');
  }

  /** Outro clique com a leitura em andamento cancelaria o pedido para enviar um igual. */
  private navegar(cursor: Cursor | null, direction: CursorPagina['direction']): void {
    if (cursor === null || this.carregando()) return;
    this.recomecou.set(false);
    this.pagina.set({ cursor, direction });
  }

  /** O cursor carrega a janela antiga: trocar o limite recomeça da primeira página. */
  trocarLimite(limite: number): void {
    if (limite === this.limite()) return;
    this.recomecou.set(false);
    this.limite.set(limite);
    this.pagina.set(undefined);
  }

  /**
   * Lê de novo a página em tela depois de uma ação que a mudou: a leitura em curso, pedida antes da
   * ação, é abandonada.
   */
  reler(): void {
    this.lista.reler();
  }

  /** Repete a leitura da página em tela; `false` quando nenhuma leitura recomeçou. */
  tentarNovamente(): boolean {
    return this.lista.reload();
  }
}

function totalDoCabecalho(valor: string | null): number | null {
  if (valor === null || !/^\d+$/.test(valor)) return null;
  const total = Number(valor);
  return Number.isSafeInteger(total) ? total : null;
}

function paginaDaResposta<T>(
  resultado: Extract<ApiResult<readonly T[]>, { ok: true }>,
  primeira: boolean,
  totalAnterior: number | null,
): PaginaLida<T> {
  const link = resultado.headers?.get('Link') ?? null;
  return {
    itens: resultado.data,
    cabecalhos: resultado.headers ?? null,
    total: primeira
      ? totalDoCabecalho(resultado.headers?.get('X-Total-Count') ?? null)
      : totalAnterior,
    cursores: { anterior: extractPrevCursor(link), proximo: extractNextCursor(link) },
  };
}
