import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { diaNoFuso } from '@uniplus/shared-utils';
import type { EnvioDasRespostas } from '@uniplus/shared-inscricao/formulario';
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
  diaDoEnvio?: string | null,
  idadeGuardada?: number | null,
): DerivadoNaTela[] {
  const { pressupostos } = formulario.formulario;
  const citados = new Map(pressupostos.dados.map((p) => [p.dadoCodigo, p]));
  const referencia = pressupostos.datasDeReferenciaDosDados.find((d) => d.dado === 'FAIXA_ETARIA');
  const dia =
    citados.has('IDADE_NA_DATA_DO_ENVIO') && idadeGuardada === undefined ? diaDoEnvio : null;
  const calculados = derivadosDoSistema(respostas, referencia?.data, dia);
  return dadosCitados([...calculados, ...idadeDoEnvioGuardada(idadeGuardada)], citados);
}

function dadosCitados(
  derivados: DerivadoDoSistema[],
  citados: ReadonlyMap<string, { readonly rotulo: string | null }>,
): DerivadoNaTela[] {
  return derivados.flatMap((d) => {
    const dado = citados.get(d.dadoCodigo);
    return dado ? [{ ...d, rotulo: dado.rotulo ?? d.dadoCodigo }] : [];
  });
}

function idadeDoEnvioGuardada(idade: number | null | undefined): DerivadoDoSistema[] {
  return typeof idade === 'number'
    ? [{ dadoCodigo: 'IDADE_NA_DATA_DO_ENVIO', valor: idade, exibicao: `${idade} anos` }]
    : [];
}

export function diaDoEnvio(envio: EnvioDasRespostas | null): string | null {
  return envio ? diaNoFuso(new Date(envio.instante), envio.fuso) : null;
}

export function idadeDaInscricao(enviada: boolean, valor: unknown): number | null | undefined {
  return enviada ? (typeof valor === 'number' ? valor : null) : undefined;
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
