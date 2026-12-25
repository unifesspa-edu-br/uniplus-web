import type { ProblemDetails } from '@uniplus/shared-core/http';
import { mensagensDasRecusas, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

type Causa = NonNullable<ProblemDetails['errors']>[number];

const CAMPO_DA_MARCACAO = /^marcacoes\[(\d+)\]/;

interface MarcacaoEnviada {
  readonly chave: string;
}

/**
 * A chave da marcação enviada que a causa aponta, pelo identificador ou pela posição do campo; nulo
 * quando a causa é de outra coisa.
 */
export function chaveDaMarcacaoApontada(
  causa: Causa,
  enviadas: readonly MarcacaoEnviada[],
): string | null {
  const identificada = causa.identificadores?.find((item) => item.lista === 'marcacoes');
  const posicao = CAMPO_DA_MARCACAO.exec(causa.field ?? '')?.[1];
  const chave =
    identificada?.identificador ??
    (posicao === undefined ? undefined : enviadas[Number(posicao)]?.chave);
  return enviadas.some((marcacao) => marcacao.chave === chave) ? (chave ?? null) : null;
}

/** Os motivos da recusa em cada marcação, pela chave do item. */
export function falhasNasMarcacoes(
  problema: ProblemDetails,
  enviadas: readonly MarcacaoEnviada[],
  tabela: TabelaDeRecusas,
): Readonly<Record<string, string>> {
  const falhas: Record<string, string> = {};
  for (const causa of problema.errors ?? []) {
    const chave = chaveDaMarcacaoApontada(causa, enviadas);
    if (!chave) continue;
    const [motivo] = mensagensDasRecusas({ ...problema, errors: [causa] }, tabela);
    falhas[chave] = falhas[chave] ? `${falhas[chave]} ${motivo}` : motivo;
  }
  return falhas;
}
