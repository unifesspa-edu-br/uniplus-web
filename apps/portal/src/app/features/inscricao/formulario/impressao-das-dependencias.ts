import type {
  DependenciasDaAvaliacao,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

/**
 * As respostas de que a avaliação depende, numa forma comparável: os dados, os subitens das ocorrências
 * (`GRUPO.DADO`) e as ocorrências de cada grupo. Duas simulações com a mesma impressão dão a mesma
 * avaliação.
 */
export function impressaoDasDependencias(
  simulacao: SimulacaoDoFormulario,
  dependencias: DependenciasDaAvaliacao | null,
): string | null {
  if (dependencias === null) return null;
  const grupos = simulacao.grupos ?? {};
  const dados = dependencias.dados.map((dado) => [dado, respostaDoDado(simulacao, dado)]);
  const ocorrencias = dependencias.grupos.map((grupo) => [
    grupo,
    (grupos[grupo] ?? []).map((o) => o.id),
  ]);
  return JSON.stringify([dados, ocorrencias]);
}

/** A resposta de um dado direto, ou as respostas do subitem (`GRUPO.DADO`) em cada ocorrência do grupo. */
function respostaDoDado(simulacao: SimulacaoDoFormulario, dado: string): unknown {
  const [grupo, subitem] = dado.split('.');
  if (subitem === undefined) return (simulacao.respostas ?? {})[dado] ?? null;
  return ((simulacao.grupos ?? {})[grupo] ?? []).map((o) => [o.id, o.respostas?.[subitem] ?? null]);
}
