import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import {
  type DerivadoDoSistema,
  type ValorJson,
  derivadosDoSistema,
} from '@uniplus/shared-inscricao/formulario';

/** Um dado que o sistema calcula, com o rótulo que o formulário dá a ele. */
export interface DerivadoNaTela extends DerivadoDoSistema {
  readonly rotulo: string;
}

/** Os dados calculados que o formulário cita, com o rótulo de lá. */
export function derivadosDoFormulario(
  formulario: FormularioApresentadoDoProcessoDto,
  respostas: Readonly<Record<string, ValorJson>>,
): DerivadoNaTela[] {
  const { pressupostos } = formulario.formulario;
  const citados = new Map(pressupostos.dados.map((p) => [p.dadoCodigo, p]));
  return derivadosDoSistema(
    respostas,
    pressupostos.datasDeReferenciaDosDados.find((data) => data.dado === 'FAIXA_ETARIA')?.data,
  )
    .filter((d) => citados.has(d.dadoCodigo))
    .map((d) => ({ ...d, rotulo: citados.get(d.dadoCodigo)?.rotulo ?? d.dadoCodigo }));
}

/** Os dados calculados de todos os formulários, cada um uma vez. */
export function derivadosSemRepeticao(
  porFormulario: ReadonlyMap<string, readonly DerivadoNaTela[]>,
): DerivadoNaTela[] {
  const todos = [...porFormulario.values()].flat();
  return todos.filter((d, i) => todos.findIndex((o) => o.dadoCodigo === d.dadoCodigo) === i);
}

/** O que o formulário recebe como pressupostos: os dados calculados que ele cita, pelo código. */
export function pressupostosDe(
  derivados: readonly DerivadoNaTela[],
): Readonly<Record<string, ValorJson>> {
  return Object.fromEntries(derivados.map((d) => [d.dadoCodigo, d.valor]));
}
