import { HttpContext } from '@angular/common/http';
import { Signal, computed, signal } from '@angular/core';
import type { AbstractControl } from '@angular/forms';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  deveRotacionarIdempotencyKey,
  idempotencyKey,
  withIdempotencyKey,
} from '@uniplus/shared-core/idempotency';

/** O que a tela mostra ao reabrir um registro cujo envio anterior ficou sem desfecho. */
export const AVISO_DO_ENVIO_PENDENTE =
  'O envio anterior destes dados ainda não terminou. Envie de novo para concluí-lo; os dados não podem ser alterados até lá.';

interface Envio<V> {
  readonly chave: string;
  readonly valores: V;
}

interface EnvioEmCurso<V> extends Envio<V> {
  readonly alvo: string;
}

/**
 * A chave de idempotência de cada registro que o formulário envia. Quando o desfecho de um envio
 * fica incerto (pedido ainda em processamento, falha do servidor ou da rede), a chave e os dados
 * enviados ficam guardados para o registro: reabri-lo devolve os mesmos dados, e o reenvio usa a
 * mesma chave, o que impede a API de executar o comando duas vezes. Abrir outro registro usa chave
 * nova sem apagar a pendência do primeiro.
 */
export class EnvioPendente<V> {
  private readonly pendentes = signal<ReadonlyMap<string, Envio<V>>>(new Map());
  private readonly alvoAberto = signal<string | null>(null);
  private readonly chaveDeReserva = signal(idempotencyKey.create());
  private emCurso: EnvioEmCurso<V> | null = null;

  /** O registro aberto tem envio sem desfecho: só se reenviam os mesmos dados. */
  readonly aguardandoReenvio: Signal<boolean> = computed(() => {
    const alvo = this.alvoAberto();
    return alvo !== null && this.pendentes().has(alvo);
  });

  /** Abre o registro e devolve os dados do envio pendente dele, se houver. */
  abrir(alvo: string): V | null {
    this.alvoAberto.set(alvo);
    const pendente = this.pendentes().get(alvo);
    if (pendente === undefined) this.chaveDeReserva.set(idempotencyKey.create());
    return pendente?.valores ?? null;
  }

  /**
   * Os dados do envio sem desfecho do registro aberto. O reenvio repete estes, e não o que a tela
   * mostra: uma releitura pode ter trocado o formulário, e a mesma chave com outro corpo é recusada.
   */
  valoresDoReenvio(): V | null {
    const alvo = this.alvoAberto();
    return alvo === null ? null : (this.pendentes().get(alvo)?.valores ?? null);
  }

  /** O contexto HTTP do envio dos valores, com a chave pendente do registro ou a de reserva. */
  contexto(valores: V): HttpContext {
    const alvo = this.alvoAberto() ?? '';
    const chave = this.pendentes().get(alvo)?.chave ?? this.chaveDeReserva();
    this.emCurso = { alvo, chave, valores };
    return withIdempotencyKey(chave);
  }

  /** Guarda o envio quando o desfecho ficou incerto; nos outros casos, esquece-o. */
  concluir(result: ApiResult<unknown>): void {
    const envio = this.emCurso;
    if (envio === null) return;
    this.emCurso = null;
    if (result.ok || deveRotacionarIdempotencyKey(result.problem)) {
      this.esquecer(envio.alvo);
      return;
    }
    this.pendentes.update((mapa) => new Map(mapa).set(envio.alvo, envio));
  }

  private esquecer(alvo: string): void {
    const mapa = new Map(this.pendentes());
    mapa.delete(alvo);
    this.pendentes.set(mapa);
    this.chaveDeReserva.set(idempotencyKey.create());
  }
}

/**
 * Trava o formulário enquanto o registro aberto aguarda reenvio e, fora disso, libera o formulário
 * que estava todo travado. Um campo que a tela desabilita por regra própria fica como está, a não
 * ser que o formulário inteiro estivesse travado: nesse caso, a tela o desabilita de novo depois.
 */
export function travarEnquantoAguardaReenvio(
  form: AbstractControl,
  envio: EnvioPendente<unknown>,
): void {
  if (envio.aguardandoReenvio()) form.disable({ emitEvent: false });
  else if (form.disabled) form.enable({ emitEvent: false });
}

/** O texto da falha com o aviso, quando o envio ficou sem desfecho e os dados ficaram travados. */
export function comAvisoDoEnvioPendente(
  texto: string | null,
  envio: EnvioPendente<unknown>,
): string | null {
  if (!envio.aguardandoReenvio()) return texto;
  return texto === null ? AVISO_DO_ENVIO_PENDENTE : `${texto} ${AVISO_DO_ENVIO_PENDENTE}`;
}

/**
 * Abre o registro no formulário: com envio pendente, os dados dele, travados; sem, os valores
 * dados, liberados. Diz se o registro aguarda reenvio, para a tela mostrar o aviso.
 */
export function abrirNoFormulario<V>(
  form: AbstractControl & { reset(valores: V): void },
  envio: EnvioPendente<V>,
  alvo: string,
  valores: V,
): boolean {
  const pendente = envio.abrir(alvo);
  form.reset(pendente ?? valores);
  travarEnquantoAguardaReenvio(form, envio);
  return pendente !== null;
}
