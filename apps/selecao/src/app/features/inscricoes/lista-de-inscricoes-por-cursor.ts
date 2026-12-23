import { computed, inject, linkedSignal, signal, type Signal } from '@angular/core';
import { type HttpResourceRequest } from '@angular/common/http';
import {
  ProblemI18nService,
  STATUS_HTTP,
  extractNextCursor,
  extractPrevCursor,
  useApiResource,
  useCursorObsoletoRecovery,
  type ApiResult,
  type Cursor,
  type CursorPagina,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import { type InscricaoDoProcessoDto } from '@uniplus/shared-data/selecao';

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
  readonly resultadoPublicado: boolean;
  readonly total: number | null;
  readonly cursores: { readonly anterior: Cursor | null; readonly proximo: Cursor | null };
}

const SEM_PAGINA: PaginaLida<never> = {
  itens: [],
  resultadoPublicado: false,
  total: null,
  cursores: { anterior: null, proximo: null },
};

interface EntradaDaLista {
  readonly escopo: Signal<string | null>;
  readonly pedido: (janela: JanelaDaPagina) => HttpResourceRequest | undefined;
}

/** Página corrente e cursores de uma lista de inscrições. */
export class ListaDeInscricoesPorCursor<T = InscricaoDoProcessoDto> {
  private readonly problemI18n = inject(ProblemI18nService);
  readonly limite = signal(LIMITE_INICIAL);
  private readonly chave = computed(() => this.entrada.escopo());
  /** Conta os descartes: a página retida só vale na leitura em que foi lida, mesmo que ninguém a tenha lido no intervalo. */
  private readonly descartes = signal(0);
  private readonly releituras = signal(0);
  private readonly chaveDaLeitura = computed(() => {
    const chave = this.chave();
    return chave === null ? null : `${this.descartes()}|${chave}`;
  });
  /** `undefined` é a primeira página: sem cursor, com `limit`. */
  private readonly pagina = linkedSignal<string | null, CursorPagina | undefined>({
    source: this.chave,
    computation: () => undefined,
  });
  readonly naPrimeiraPagina = computed(() => this.pagina() === undefined);
  /** A lista voltou à primeira página porque o cursor da navegação deixou de valer. */
  readonly recomecou = linkedSignal({ source: this.chave, computation: () => false });

  private readonly lista = useApiResource<readonly T[]>(() => {
    if (this.chave() === null) return undefined;
    this.releituras();
    const pagina = this.pagina();
    return this.entrada.pedido({
      cursor: pagina?.cursor,
      direction: pagina?.direction,
      limit: pagina === undefined ? this.limite() : undefined,
    });
  });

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

  readonly inscricoes = computed(() => this.ultimaPagina().itens);
  readonly resultadoPublicado = computed(() => this.ultimaPagina().resultadoPublicado);
  readonly total = computed(() => this.ultimaPagina().total);
  readonly cursores = computed(() => this.ultimaPagina().cursores);
  readonly carregando = this.lista.isLoading;
  readonly problem = this.lista.problem;
  readonly resposta = this.lista.value;

  readonly situacao = computed<SituacaoDaLista>(() => {
    const problema = this.lista.problem();
    if (problema?.status === STATUS_HTTP.NAO_ENCONTRADO) return { estado: 'nao-encontrado' };
    if (problema?.status === STATUS_HTTP.SEM_PERMISSAO) return { estado: 'acesso-negado' };
    if (problema !== null) {
      return { estado: 'falha', mensagem: this.problemI18n.resolve(problema).title };
    }
    if (this.lista.error() !== undefined) {
      return { estado: 'falha', mensagem: this.problemI18n.semResposta().title };
    }
    return this.lista.value() === undefined ? { estado: 'lendo' } : { estado: 'lido' };
  });

  constructor(private readonly entrada: EntradaDaLista) {
    // O cursor deixou de continuar a consulta: repeti-lo repetiria a recusa, então recomeça.
    useCursorObsoletoRecovery({
      problem: this.lista.problem,
      pagina: this.pagina,
      reiniciarPagina: () => this.pagina.set(undefined),
      aoRecuperar: () => this.recomecou.set(true),
    });
  }

  recomecar(): void {
    this.recomecou.set(false);
    if (this.pagina() === undefined) {
      if (!this.lista.reload()) this.releituras.update((quantidade) => quantidade + 1);
    } else this.pagina.set(undefined);
  }

  descartar(): void {
    this.descartes.update((n) => n + 1);
    this.recomecou.set(false);
    this.pagina.set(undefined);
  }

  proximaPagina(): void {
    const proximo = this.cursores().proximo;
    if (proximo === null) return;
    this.recomecou.set(false);
    this.pagina.set({ cursor: proximo, direction: 'next' });
  }

  paginaAnterior(): void {
    const anterior = this.cursores().anterior;
    if (anterior === null) return;
    this.recomecou.set(false);
    this.pagina.set({ cursor: anterior, direction: 'prev' });
  }

  /** O cursor carrega a janela antiga: trocar o limite recomeça da primeira página. */
  trocarLimite(limite: number): void {
    if (limite === this.limite()) return;
    this.recomecou.set(false);
    this.limite.set(limite);
    this.pagina.set(undefined);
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
    resultadoPublicado: resultado.headers?.get('X-Resultado-Publicado') === 'true',
    total: primeira
      ? totalDoCabecalho(resultado.headers?.get('X-Total-Count') ?? null)
      : totalAnterior,
    cursores: { anterior: extractPrevCursor(link), proximo: extractNextCursor(link) },
  };
}
