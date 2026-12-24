import type { ProblemDetails, RecusaDoComando } from '@uniplus/shared-core/http';
import { mensagensDasRecusas, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

export const TEXTO_DA_RESPOSTA_INCERTA_DO_PARECER =
  'Não sabemos se o parecer foi registrado. Pode repetir: o sistema não registra duas vezes o mesmo pedido. Para conferir, atualize a lista.';
export const TEXTO_DO_RESULTADO_JA_PUBLICADO =
  'O resultado desta etapa já foi publicado e não aceita novo parecer.';

export function mudouConfiguracao(recusa: RecusaDoComando | null): boolean {
  const codigos = ['configuracao_mudou', 'designacao_mudou'].map(
    (codigo) => `uniplus.selecao.ato_da_banca.${codigo}`,
  );
  const problema = recusa?.problema;
  return (
    !!problema &&
    (codigos.includes(problema.code) ||
      !!problema.errors?.some((erro) => codigos.includes(erro.code)))
  );
}

/** A posição, no pedido, que um campo como `inscricaoIds[2]` aponta. */
function posicaoNoCampo(field: string | undefined, lista: string): number | null {
  const partes = /^(\w+)\[(\d+)\]$/.exec(field ?? '');
  const indice = partes?.[1] === lista ? partes[2] : undefined;
  if (indice === undefined) return null;
  const posicao = Number(indice);
  return Number.isSafeInteger(posicao) ? posicao : null;
}

export function posicaoDaInscricao(field: string | undefined): number | null {
  return posicaoNoCampo(field, 'inscricaoIds');
}

export function recusasPorPosicao(
  problema: ProblemDetails,
  tabela: TabelaDeRecusas,
  lista = 'inscricaoIds',
): ReadonlyMap<number, readonly string[]> {
  const grupos = new Map<number, string[]>();
  for (const causa of problema.errors ?? []) {
    const posicao = posicaoNoCampo(causa.field, lista);
    if (posicao === null) continue;
    const mensagens = mensagensDasRecusas({ ...problema, errors: [causa] }, tabela);
    grupos.set(posicao, [...(grupos.get(posicao) ?? []), ...mensagens]);
  }
  return grupos;
}
