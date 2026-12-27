import {
  HttpHeaders,
  HttpResourceOptions,
  HttpResourceRef,
  HttpResourceRequest,
  httpResource,
} from '@angular/common/http';
import {
  ResourceRef,
  ResourceStatus,
  Signal,
  WritableSignal,
  computed,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { ApiResult } from './api-result';
import { ProblemDetails } from './problem-details';

/**
 * Wrapper reativo que adapta `httpResource` ao envelope `ApiResult<T>` do
 * `apiResultInterceptor` (ADR-0011 + ADR-0012). Helper padrão para
 * **detail/list pages que fazem GET reativo por signals** (ADR-0018).
 *
 * **Quando usar:**
 * - GET cujo URL/query params dependem de signals (route param, filtro UI,
 *   cursor de paginação) — `httpResource` cancela request anterior nativamente.
 * - Composição com `computed`/`effect`/`linkedSignal` no template.
 *
 * **POST que só consulta** (o termo buscado não pode ir no endereço) usa `useApiConsulta`, sobre o
 * método do cliente. Gravação não usa nenhum dos dois.
 *
 * **Quando NÃO usar (guidance Angular oficial — ADR-0018):**
 * - Mutações (POST/PUT/PATCH/DELETE) — use `HttpClient` direto via service.
 *   `httpResource` é GET-only por design e o time Angular recomenda
 *   explicitamente evitar para mutações.
 * - Fire-and-forget side effects sem mapeamento natural pra Resource.
 * - Operações que precisam controle fino do Observable (`combineLatest`,
 *   `retry` com backoff custom, `debounceTime` específico) — HttpClient
 *   continua melhor.
 *
 * **Risco residual:** `httpResource` está marcado `@experimental` desde Angular
 * 19.2 (Angular 21 ainda não promoveu). Adoção isolada por este wrapper limita
 * o blast radius de breaking changes a este arquivo.
 */
export interface UseApiResourceRef<T> {
  /**
   * Envelope `ApiResult<T>` cru — `undefined` durante loading inicial. Use
   * quando precisar inspecionar `headers`/`status` do envelope (ex.: extrair
   * cursor `Link` rel="next" pós-listagem). Para o caminho feliz de leitura,
   * prefira `data()`/`problem()`.
   */
  readonly value: Signal<ApiResult<T> | undefined>;
  /**
   * Dado tipado quando `value().ok === true`. `null` durante loading, em
   * failure (4xx/5xx) ou em erro fora do contrato. Pensado para binding
   * direto no template (`@if (resource.data(); as edital)`).
   */
  readonly data: Signal<T | null>;
  /**
   * `ProblemDetails` (RFC 9457 + extensions Uni+) quando `value().ok === false`.
   * `null` durante loading, em sucesso ou em erro fora do contrato. Pensado
   * para binding com `ProblemI18nService`.
   */
  readonly problem: Signal<ProblemDetails | null>;
  /**
   * `true` enquanto `httpResource` está em `loading` ou `reloading`. Reflete
   * exatamente `HttpResourceRef.isLoading`.
   */
  readonly isLoading: Signal<boolean>;
  /**
   * Estado bruto do `Resource` (`idle | loading | reloading | resolved |
   * error | local`). Use para casos avançados; `data()`/`problem()`/`isLoading()`
   * cobrem 99% dos templates.
   */
  readonly status: Signal<ResourceStatus>;
  /** Status HTTP da última resposta, quando disponível. */
  readonly statusCode: Signal<number | undefined>;
  /** Headers da última resposta — útil para Link rel="next" (cursor). */
  readonly headers: Signal<HttpHeaders | undefined>;
  /**
   * Erro **fora** do contrato `ApiResult` — raro, porque o
   * `apiResultInterceptor` envelopa todo `HttpErrorResponse`. Populado apenas
   * quando algo escapa de toda a chain de interceptors (ex.: erro síncrono
   * lançado por outro interceptor de auth/logging). **Nunca lança** — leitura
   * segura. Quando `error()` é truthy, `value()`/`data()`/`problem()` retornam
   * ausência (`undefined`/`null`) por contrato deste helper, isolando o caller
   * do throw nativo de `Resource.value()` em status `'error'`.
   */
  readonly error: Signal<Error | undefined>;
  /**
   * `true` se já há um `value` carregado (qualquer ApiResult). Leitura
   * point-in-time — proxy direto de `HttpResourceRef.hasValue()`. **Não é
   * signal reativo:** `@if (resource.hasValue())` no template só re-avalia
   * quando outro signal lido na mesma expressão muda; para gating reativo,
   * prefira `@if (resource.value())` (signal) ou um `computed` derivado.
   */
  hasValue(): boolean;
  /**
   * Força nova execução do `requestFn` atual (mesma URL/dependências
   * reativas). Com uma leitura em andamento, devolve `false` e não faz nada;
   * depois de uma mutação, use `reler()`.
   */
  reload(): boolean;
  /**
   * Consulta de novo mesmo com uma leitura em andamento, que é cancelada: ela
   * pode ter partido antes do que acabou de ser gravado. Sem leitura em
   * andamento, mantém o valor atual até a resposta chegar.
   */
  reler(): void;
  /** Aplica uma resposta já recebida, sem iniciar outra leitura. */
  aplicar(resposta: ApiResult<T>): void;
  /**
   * Esquece o que foi lido e abandona a leitura em andamento. Chame antes de o pedido passar a
   * `undefined`: só assim o recurso do Angular não conserva a resposta anterior na memória.
   */
  descartar(): void;
  /** Cleanup manual; o `DestroyRef` do contexto de injeção faz isto sozinho. */
  destroy(): void;
}

/**
 * `Resource.value()` **lança `ResourceValueError`** quando `status() === 'error'` (caso real:
 * interceptor não-HTTP que escapa do envelope `ApiResult` — vide ADR-0018 §"esta ADR não
 * decide"). Sem o guard contra `error()`, `value()`/`data()`/`problem()` propagam a exceção
 * durante change detection e a página crasha em vez de renderizar a mensagem de erro. O helper
 * padroniza: em estado de erro, todos os derivados retornam ausência (`undefined`/`null`) e o
 * caller diferencia via `error()` (que nunca lança).
 */
function sinaisDoEnvelope<T>(
  resource: ResourceRef<ApiResult<T> | undefined>,
): Pick<UseApiResourceRef<T>, 'value' | 'data' | 'problem'> {
  const envelope = computed(() => (resource.error() ? undefined : resource.value()));
  return {
    value: envelope,
    data: computed(() => dadoDe(envelope())),
    problem: computed(() => problemaDe(envelope())),
  };
}

function dadoDe<T>(envelope: ApiResult<T> | undefined): T | null {
  return envelope?.ok ? envelope.data : null;
}

function problemaDe<T>(envelope: ApiResult<T> | undefined): ProblemDetails | null {
  return envelope && !envelope.ok ? envelope.problem : null;
}

/**
 * Cria um `UseApiResourceRef<T>` ancorado em `httpResource` + envelope
 * `ApiResult<T>`. Deve ser chamado em contexto de injeção (constructor de
 * componente, factory, ou `runInInjectionContext`).
 *
 * Aceita as duas formas suportadas por `httpResource`:
 *
 * - **String reativa** — quando só a URL muda:
 *   ```ts
 *   const r = useApiResource<EditalDto>(() => `/api/selecao/editais/${this.id()}`);
 *   ```
 * - **`HttpResourceRequest` reativo** — quando precisa de `params`/`headers`/
 *   `context` (vendor MIME, etc.):
 *   ```ts
 *   const r = useApiResource<EditalDto>(() => ({
 *     url: `/api/selecao/editais/${this.id()}`,
 *     context: withVendorMime('edital', 1),
 *   }));
 *   ```
 *
 * Quando `request()` retorna `undefined`, nenhuma request é disparada
 * (status fica em `idle`) — útil para condicionar a presença de um valor
 * dependente.
 *
 * `options.defaultValue` e `options.parse` são vedados aqui:
 * - `defaultValue` quebraria a discriminação `value === undefined` ⇄ "ainda
 *   não carregou" — o helper já modela "ausência" como `data() === null`.
 * - `parse` violaria o contrato com o `apiResultInterceptor` (que sempre
 *   envelopa em `ApiResult<T>`).
 */
export function useApiResource<T>(
  request: () => string | HttpResourceRequest | undefined,
  options?: Omit<HttpResourceOptions<ApiResult<T>, unknown>, 'defaultValue' | 'parse'>,
): UseApiResourceRef<T> {
  const releiturasPedidas = signal(0);
  const resource = httpResource<ApiResult<T>>(() => {
    releiturasPedidas();
    return comoRequisicao(request());
  }, options);
  return {
    ...sinaisDoEnvelope(resource),
    ...repasseDoResource(resource),
    reler: () => relerRecurso(resource, releiturasPedidas),
  };
}

/** `reload()` mantém o valor; só quando ele é recusado é que um pedido novo cancela o anterior. */
function relerRecurso(
  resource: Pick<ResourceRef<unknown>, 'reload'>,
  releiturasPedidas: WritableSignal<number>,
): void {
  if (!resource.reload()) releiturasPedidas.update((quantidade) => quantidade + 1);
}

function comoRequisicao(
  pedido: string | HttpResourceRequest | undefined,
): HttpResourceRequest | undefined {
  return typeof pedido === 'string' ? { url: pedido } : pedido;
}

function repasseDoResource<T>(
  resource: HttpResourceRef<ApiResult<T> | undefined>,
): Omit<UseApiResourceRef<T>, 'value' | 'data' | 'problem' | 'reler'> {
  return {
    isLoading: resource.isLoading,
    status: resource.status,
    statusCode: resource.statusCode,
    headers: resource.headers,
    error: resource.error,
    hasValue: () => resource.hasValue(),
    reload: () => resource.reload(),
    ...escritaDoResource(resource),
    destroy: () => resource.destroy(),
  };
}

function escritaDoResource<T>(
  resource: ResourceRef<ApiResult<T> | undefined>,
): Pick<UseApiResourceRef<T>, 'aplicar' | 'descartar'> {
  return {
    aplicar: (resposta) => resource.set(resposta),
    descartar: () => resource.set(undefined),
  };
}

function recursoDaConsulta<T>(
  consulta: () => Observable<ApiResult<T>> | undefined,
  releiturasPedidas: Signal<number>,
): ResourceRef<ApiResult<T> | undefined> {
  return rxResource<ApiResult<T>, Observable<ApiResult<T>> | undefined>({
    params: () => {
      releiturasPedidas();
      return consulta();
    },
    stream: ({ params }) => params,
  });
}

/** O que uma consulta por método do cliente oferece: o subconjunto comum com `useApiResource`. */
export type UseApiConsultaRef<T> = Pick<
  UseApiResourceRef<T>,
  'value' | 'data' | 'problem' | 'error' | 'isLoading' | 'reload' | 'reler'
>;

/**
 * A leitura reativa de um método do cliente, para o POST que só consulta (ADR-0018: POST vai pelo
 * `HttpClient`). `consulta` lê os sinais e monta o `Observable`, que só envia ao ser assinado; trocar
 * um deles cancela o pedido anterior, e `undefined` não envia nada. Contexto de injeção.
 */
export function useApiConsulta<T>(
  consulta: () => Observable<ApiResult<T>> | undefined,
): UseApiConsultaRef<T> {
  const releiturasPedidas = signal(0);
  const resource = recursoDaConsulta(consulta, releiturasPedidas);
  return {
    ...sinaisDoEnvelope(resource),
    error: resource.error,
    isLoading: resource.isLoading,
    reload: () => resource.reload(),
    reler: () => relerRecurso(resource, releiturasPedidas),
  };
}
