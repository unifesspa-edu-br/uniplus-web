import { Signal, computed, inject } from '@angular/core';
import {
  ProblemI18nService,
  STATUS_HTTP,
  type ProblemDetails,
  type UseApiResourceRef,
} from '@uniplus/shared-core/http';
import { acompanharLeitura, type LeituraAcompanhada } from '../alerta-nova-tentativa';

/** `nao-encontrada` (404) e `acesso-negado` (403) são recusas da API, que não se repetem. */
export type SituacaoDaLeitura = 'lendo' | 'nao-encontrada' | 'acesso-negado' | 'falha' | 'lida';

export interface LeituraDaTela {
  readonly situacao: Signal<SituacaoDaLeitura>;
  /** O título com que a API negou o acesso. */
  readonly motivo: Signal<string>;
  readonly falha: LeituraAcompanhada;
}

/** O que só quem lê sabe dizer sobre a resposta. */
export interface OpcoesDaLeitura {
  /** A recusa também quer dizer que não há o que ler. */
  readonly ehAusencia?: (problema: ProblemDetails) => boolean;
  /** A resposta chegou, mas a tela não consegue lê-la: é falha, com nova tentativa. */
  readonly ilegivel?: Signal<boolean>;
  /** O registro em leitura; ao trocar, a fase da nova tentativa volta ao início. */
  readonly registro?: Signal<string | null>;
}

const RESPOSTA_ILEGIVEL = 'O sistema respondeu com dados que esta tela não consegue ler.';

/** A recusa que a API deu; `null` quando o que houve não foi recusa de acesso nem de ausência. */
function recusaDoRecurso(
  problema: ProblemDetails | null,
  ehAusencia: (problema: ProblemDetails) => boolean,
): SituacaoDaLeitura | null {
  if (problema === null) return null;
  if (problema.status === STATUS_HTTP.NAO_ENCONTRADO || ehAusencia(problema))
    return 'nao-encontrada';
  return problema.status === STATUS_HTTP.SEM_PERMISSAO ? 'acesso-negado' : null;
}

function situacaoDoRecurso<T>(
  recurso: UseApiResourceRef<T>,
  { ehAusencia = () => false, ilegivel }: OpcoesDaLeitura,
): SituacaoDaLeitura {
  const problema = recurso.problem();
  const recusa = recusaDoRecurso(problema, ehAusencia);
  if (recusa !== null) return recusa;
  if (problema?.status !== undefined || recurso.error() !== undefined) return 'falha';
  if (recurso.value() === undefined) return 'lendo';
  return ilegivel?.() ? 'falha' : 'lida';
}

const RECUSAS: readonly SituacaoDaLeitura[] = ['nao-encontrada', 'acesso-negado'];

function mensagemDaFalha<T>(recurso: UseApiResourceRef<T>, textos: ProblemI18nService): string {
  const problema = recurso.problem();
  if (problema !== null) return textos.resolve(problema).title;
  return recurso.error() === undefined && recurso.value() !== undefined
    ? RESPOSTA_ILEGIVEL
    : textos.semResposta().title;
}

/** Para onde vai o foco e em qual registro está a leitura. */
interface AlvoDaLeitura {
  readonly destino: () => HTMLElement | null | undefined;
  readonly registro?: Signal<string | null>;
}

/** O alerta de falha com nova tentativa; chamar em contexto de injeção. */
function alertaDaFalha<T>(
  recurso: UseApiResourceRef<T>,
  situacao: Signal<SituacaoDaLeitura>,
  alvo: AlvoDaLeitura,
): LeituraAcompanhada {
  const textos = inject(ProblemI18nService);
  return acompanharLeitura({
    falha: computed(() => (situacao() === 'falha' ? mensagemDaFalha(recurso, textos) : null)),
    pendente: recurso.isLoading,
    recarregar: () => recurso.reload(),
    registro: alvo.registro,
    destino: alvo.destino,
    recusada: computed(() => RECUSAS.includes(situacao())),
  });
}

/** Chamar em contexto de injeção. */
export function acompanharLeituraDaTela<T>(
  recurso: UseApiResourceRef<T>,
  destino: () => HTMLElement | null | undefined,
  opcoes: OpcoesDaLeitura = {},
): LeituraDaTela {
  const situacao = computed(() => situacaoDoRecurso(recurso, opcoes));
  const motivo = computed(() => recurso.problem()?.title ?? '');
  return {
    situacao,
    motivo,
    falha: alertaDaFalha(recurso, situacao, { destino, registro: opcoes.registro }),
  };
}
