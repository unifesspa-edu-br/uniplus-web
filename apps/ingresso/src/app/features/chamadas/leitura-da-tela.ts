import { Signal, computed, inject } from '@angular/core';
import {
  ProblemI18nService,
  STATUS_HTTP,
  motivoDaRecusa,
  type UseApiResourceRef,
} from '@uniplus/shared-core/http';
import { acompanharLeitura, type LeituraAcompanhada } from '@uniplus/shared-ui/components';

/** `nao-encontrada` (404) e `acesso-negado` (403) são recusas da API, que não se repetem. */
export type SituacaoDaLeitura = 'lendo' | 'nao-encontrada' | 'acesso-negado' | 'falha' | 'lida';

export interface LeituraDaTela {
  readonly situacao: Signal<SituacaoDaLeitura>;
  /** O motivo que a API deu para negar o acesso. */
  readonly motivo: Signal<string>;
  readonly falha: LeituraAcompanhada;
}

function situacaoDoRecurso<T>(recurso: UseApiResourceRef<T>): SituacaoDaLeitura {
  const status = recurso.problem()?.status;
  if (status === STATUS_HTTP.NAO_ENCONTRADO) return 'nao-encontrada';
  if (status === STATUS_HTTP.SEM_PERMISSAO) return 'acesso-negado';
  if (status !== undefined || recurso.error() !== undefined) return 'falha';
  return recurso.value() === undefined ? 'lendo' : 'lida';
}

const RECUSAS: readonly SituacaoDaLeitura[] = ['nao-encontrada', 'acesso-negado'];

function motivoDoRecurso<T>(recurso: UseApiResourceRef<T>): string {
  const problema = recurso.problem();
  return problema === null ? '' : motivoDaRecusa(problema);
}

function mensagemDaFalha<T>(recurso: UseApiResourceRef<T>, textos: ProblemI18nService): string {
  const problema = recurso.problem();
  return problema === null ? textos.semResposta().title : textos.resolve(problema).title;
}

/** Chamar em contexto de injeção. */
export function acompanharLeituraDaTela<T>(
  recurso: UseApiResourceRef<T>,
  destino: () => HTMLElement | null | undefined,
): LeituraDaTela {
  const textos = inject(ProblemI18nService);
  const situacao = computed(() => situacaoDoRecurso(recurso));
  const falha = acompanharLeitura({
    falha: computed(() => (situacao() === 'falha' ? mensagemDaFalha(recurso, textos) : null)),
    pendente: recurso.isLoading,
    recarregar: () => recurso.reload(),
    destino,
    recusada: computed(() => RECUSAS.includes(situacao())),
  });
  return { situacao, motivo: computed(() => motivoDoRecurso(recurso)), falha };
}
