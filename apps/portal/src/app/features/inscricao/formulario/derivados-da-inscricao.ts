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
): DerivadoNaTela[] {
  const { pressupostos } = formulario.formulario;
  const citados = new Map(pressupostos.dados.map((p) => [p.dadoCodigo, p]));
  const referencia = pressupostos.datasDeReferenciaDosDados.find((d) => d.dado === 'FAIXA_ETARIA');
  const dia = citados.has('IDADE_NA_DATA_DO_ENVIO') ? diaDoEnvio : null;
  const calculados = derivadosDoSistema(respostas, referencia?.data, dia);
  return dadosCitados(calculados, citados);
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

export function diaDoEnvio(envio: EnvioDasRespostas | null): string | null {
  return envio ? diaNoFuso(new Date(envio.instante), envio.fuso) : null;
}

/**
 * O dia contra o qual a tela calcula a idade, como a API (`DiaDaIdade`): o dia gravado no envio vale;
 * sem ele, no rascunho vale o dia de agora e na inscrição enviada não há idade.
 */
export function diaDaIdade(
  gravado: string | undefined,
  enviada: boolean,
  agora: string | null,
): string | null {
  return gravado ?? (enviada ? null : agora);
}

/** O que o formulário recebe como pressupostos: os dados calculados que ele cita, pelo código. */
export function pressupostosDe(
  derivados: readonly DerivadoNaTela[],
): Readonly<Record<string, ValorJson>> {
  return Object.fromEntries(derivados.map((d) => [d.dadoCodigo, d.valor]));
}
