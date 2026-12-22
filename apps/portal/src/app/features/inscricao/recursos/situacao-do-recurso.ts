import type {
  ImpedimentoDoRecursoDto,
  RecursoDaInscricaoDto,
  RecursoDto,
} from '@uniplus/shared-data/selecao';
import { FUSO_INSTITUCIONAL, formatarDataComFuso } from '@uniplus/shared-utils';

export const FORA_DO_PRAZO = 'uniplus.selecao.recurso.fora_do_prazo';

/** O que a pessoa pode fazer no prazo: apresentar o recurso, alterar o que apresentou ou só consultar. */
export type ModoDoRecurso = 'apresentar' | 'alterar' | 'soLeitura';

/** A última versão enviada, com o ETag que a alteração devolve à API. */
export interface RecursoGravado {
  readonly recurso: RecursoDto;
  readonly eTag: string;
}

export interface VersaoGravada {
  readonly numero: number;
  readonly enviadaEm: string;
}

/** O que foi lido da API sobre o recurso num prazo; `gravado` é nulo quando ele não foi lido. */
export interface SituacaoLida {
  readonly naLista: RecursoDaInscricaoDto;
  readonly gravado: RecursoGravado | null;
}

export function modoDoRecurso({ naLista, gravado }: SituacaoLida): ModoDoRecurso {
  if (naLista.podeApresentar) return 'apresentar';
  return naLista.podeAlterar && gravado?.recurso.podeAlterar ? 'alterar' : 'soLeitura';
}

/** O prazo já terminou, conforme a lista ou conforme a leitura do recurso, que pode ser posterior. */
export function prazoTerminou({ naLista, gravado }: SituacaoLida): boolean {
  return naLista.impedimento?.codigo === FORA_DO_PRAZO || gravado?.recurso.podeAlterar === false;
}

export function versaoGravada({ naLista, gravado }: SituacaoLida): VersaoGravada | null {
  if (gravado) return { numero: gravado.recurso.versao, enviadaEm: gravado.recurso.apresentadaEm };
  return naLista.recurso
    ? { numero: naLista.recurso.versaoAtual, enviadaEm: naLista.recurso.ultimaVersaoEm }
    : null;
}

/** Data e hora de um envio, no horário de Belém. */
export function dataDoEnvioPorExtenso(instante: string): string {
  return formatarDataComFuso(instante, { id: FUSO_INSTITUCIONAL, nome: 'Belém' });
}

export function avisoDoPrazoTerminado(versao: VersaoGravada | null): string {
  return `O prazo do recurso terminou. ${oQueVale(versao)}`;
}

export function avisoDoImpedimento(
  impedimento: ImpedimentoDoRecursoDto,
  versao: VersaoGravada | null,
): string {
  return versao ? `${impedimento.mensagem} ${oQueVale(versao)}` : impedimento.mensagem;
}

function oQueVale(versao: VersaoGravada | null): string {
  return versao
    ? `Vale a versão ${versao.numero}, enviada em ${dataDoEnvioPorExtenso(versao.enviadaEm)}.`
    : 'Nenhum recurso foi enviado.';
}
