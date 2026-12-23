import type { ProblemDetails } from '@uniplus/shared-core/http';

const PREFIXO = 'uniplus.selecao.classificacao.';
const CONFIRMACAO_EXIGIDA = `${PREFIXO}publicacao_sem_calculo_nao_confirmada`;
/** As causas que só explicam por que não há cálculo: vão junto da confirmação, não no resumo. */
const RAZOES: ReadonlySet<string> = new Set(
  ['calculo_local_nao_previsto', 'regra_sem_calculo', 'homologacao_das_inscricoes_sem_calculo'].map(
    (razao) => `${PREFIXO}${razao}`,
  ),
);

/** A recusa que pede a confirmação de publicar sem cálculo. */
export interface RecusaSemCalculo {
  readonly razoes: readonly string[];
  /** A mesma recusa sem as razões, para os campos e o resumo. */
  readonly restante: ProblemDetails;
}

/** `null` quando a recusa não pede a confirmação. O código vem na raiz ou em uma das causas. */
export function separarRecusaSemCalculo(problema: ProblemDetails): RecusaSemCalculo | null {
  const causas = problema.errors ?? [];
  const pedeConfirmacao =
    problema.code === CONFIRMACAO_EXIGIDA ||
    causas.some((causa) => causa.code === CONFIRMACAO_EXIGIDA);
  if (!pedeConfirmacao) return null;
  return {
    razoes: causas.filter((causa) => RAZOES.has(causa.code)).map((causa) => causa.message),
    restante: { ...problema, errors: causas.filter((causa) => !RAZOES.has(causa.code)) },
  };
}
