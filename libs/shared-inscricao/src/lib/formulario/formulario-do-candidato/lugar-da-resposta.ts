import type { SimulacaoDoFormulario, ValorJson } from './interpretador/regras-do-formulario';
import { chaveDaResposta } from './valor-de-municipio-gravado';

/** Onde uma resposta fica no preenchimento: num dado do formulário ou no de uma ocorrência de grupo. */
export interface LugarDaResposta {
  readonly dado: string;
  readonly ocorrencia?: { readonly grupo: string; readonly id: string };
}

type Respostas<V> = Readonly<Record<string, V>> | null | undefined;

/** Respostas e ocorrências de grupo, na simulação da tela ou no corpo que vai à API. */
interface PreenchimentoPorLugar<V> {
  readonly respostas?: Respostas<V>;
  readonly grupos?: Readonly<
    Record<string, readonly { readonly id: string; readonly respostas?: Respostas<V> }[] | null>
  > | null;
}

/** O código com que a tela e o servidor nomeiam a resposta. */
export function chaveDoLugar({ dado, ocorrencia }: LugarDaResposta): string {
  return chaveDaResposta(dado, ocorrencia);
}

export function respostaNoLugar<V>(
  { respostas, grupos }: PreenchimentoPorLugar<V>,
  { dado, ocorrencia }: LugarDaResposta,
): V | undefined {
  if (!ocorrencia) return respostas?.[dado];
  return grupos?.[ocorrencia.grupo]?.find((o) => o.id === ocorrencia.id)?.respostas?.[dado];
}

/** O preenchimento com uma resposta trocada; indefinida, ela sai. A ocorrência que não existe não se cria. */
export function comRespostaNoLugar(
  simulacao: SimulacaoDoFormulario,
  { dado, ocorrencia }: LugarDaResposta,
  valor: ValorJson | undefined,
): SimulacaoDoFormulario {
  if (!ocorrencia) {
    return { ...simulacao, respostas: comResposta(simulacao.respostas, dado, valor) };
  }
  const { grupo, id } = ocorrencia;
  const ocorrencias = (simulacao.grupos?.[grupo] ?? []).map((o) =>
    o.id === id ? { ...o, respostas: comResposta(o.respostas, dado, valor) } : o,
  );
  return { ...simulacao, grupos: { ...simulacao.grupos, [grupo]: ocorrencias } };
}

function comResposta(
  respostas: Respostas<ValorJson>,
  dado: string,
  valor: ValorJson | undefined,
): Readonly<Record<string, ValorJson>> {
  const outras = Object.entries(respostas ?? {}).filter(([codigo]) => codigo !== dado);
  return Object.fromEntries(valor === undefined ? outras : [...outras, [dado, valor]]);
}
