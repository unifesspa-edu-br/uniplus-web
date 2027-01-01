import { type ResourceRef, type Signal, computed } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { type Observable, catchError, of } from 'rxjs';
import { type LeituraAcompanhada, acompanharLeitura } from '@uniplus/shared-ui/components';

import {
  type DesfechoDaLeitura,
  FALHA_SEM_RESPOSTA,
  type FalhaDaLeitura,
} from './carga-do-recurso';

export interface PedidoDaPagina<P, T> {
  /** O que identifica a leitura: ela se repete quando muda. */
  readonly parametros: () => P;
  readonly ler: (parametros: P) => Observable<DesfechoDaLeitura<T>>;
  /** O registro em leitura; ao trocar, a fase da nova tentativa volta ao início. */
  readonly registro: Signal<string | null>;
  /** Quem recebe o foco quando uma nova tentativa dá certo. */
  readonly destino: () => HTMLElement | null | undefined;
}

export interface LeituraDaPagina<T> {
  readonly dado: Signal<T | null>;
  readonly carregando: Signal<boolean>;
  /** O motivo da falha que não muda repetindo a leitura. */
  readonly recusa: Signal<string | null>;
  /** A falha que pode passar, com a nova tentativa. */
  readonly acompanhamento: LeituraAcompanhada;
}

/** A leitura de uma página que só consulta. Criar em contexto de injeção. */
export function lerNaPagina<P, T>(pedido: PedidoDaPagina<P, T>): LeituraDaPagina<T> {
  const leitura = rxResource({
    params: pedido.parametros,
    stream: ({ params }) => lerSemErro(pedido.ler(params)),
  });
  const desfecho = computed(() => (leitura.hasValue() ? leitura.value() : null));
  const falhas = separarFalhas(computed(() => falhaDe(desfecho())));
  const dado = computed(() => dadoDe(desfecho()));
  return { dado, ...acompanhar(leitura, falhas, pedido) };
}

type Falhas = ReturnType<typeof separarFalhas>;

function acompanhar(
  leitura: Pick<ResourceRef<unknown>, 'isLoading' | 'reload'>,
  { recusa, passageira }: Falhas,
  pedido: Pick<PedidoDaPagina<unknown, unknown>, 'destino' | 'registro'>,
): Omit<LeituraDaPagina<unknown>, 'dado'> {
  const acompanhamento = acompanharLeitura({
    falha: passageira,
    recusada: computed(() => recusa() !== null),
    pendente: leitura.isLoading,
    recarregar: () => leitura.reload(),
    destino: pedido.destino,
    registro: pedido.registro,
  });
  return { carregando: leitura.isLoading, recusa, acompanhamento };
}

/** A falha que não muda repetindo a leitura fica fora da nova tentativa. */
export function separarFalhas(falha: Signal<FalhaDaLeitura | null>) {
  return {
    recusa: computed(() => (falha()?.definitiva ? (falha()?.mensagem ?? null) : null)),
    passageira: computed(() => (falha()?.definitiva ? null : (falha()?.mensagem ?? null))),
  };
}

function lerSemErro<T>(
  leitura: Observable<DesfechoDaLeitura<T>>,
): Observable<DesfechoDaLeitura<T>> {
  return leitura.pipe(catchError(() => of({ ok: false as const, falha: FALHA_SEM_RESPOSTA })));
}

function dadoDe<T>(desfecho: DesfechoDaLeitura<T> | null): T | null {
  return desfecho?.ok ? desfecho.dado : null;
}

function falhaDe<T>(desfecho: DesfechoDaLeitura<T> | null): FalhaDaLeitura | null {
  return desfecho === null || desfecho.ok ? null : desfecho.falha;
}
