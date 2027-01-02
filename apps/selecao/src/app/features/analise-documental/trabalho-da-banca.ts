import { InjectionToken } from '@angular/core';
import type {
  BancaDeAvaliacaoDto,
  LocalDaBancaDeAvaliacao,
  ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';
import { formatarDataBr, hojeNoFusoInstitucional } from '@uniplus/shared-utils';

import {
  decidePorVotacao,
  ehBancaDePreAnalise,
  fazAnalisePorUmaPessoa,
} from '../../acesso/capacidades-na-banca';
import {
  rotaDaAnaliseDocumental,
  rotaDaPreAnalise,
  rotaDaVotacao,
  SEGMENTO_DA_ANALISE,
  SEGMENTO_DA_PRE_ANALISE,
  SEGMENTO_DA_VOTACAO,
} from './rota-da-analise-documental';

/** O que muda na lista de cadastros conforme o que a banca faz com eles. */
export interface TrabalhoDaBanca {
  /** Nulo quando a tela é chamada pelo nome da banca, que pode decidir por votação. */
  readonly titulo: string | null;
  readonly segmento: string;
  /** Como as frases dizem o cadastro que está com alguém: «2 cadastros em análise». */
  readonly emAndamento: string;
  readonly rotuloEmAndamento: string;
  readonly nomeDaLista: string;
  /** Se a banca examina os recursos dos cadastros que indeferiu. */
  readonly reexamina: boolean;
  /** Se esta tela atribui e redistribui os cadastros. */
  readonly distribui: boolean;
  /** Sem assumir, todo integrante vê todos os cadastros, e nenhum fica com uma só pessoa. */
  readonly seAssume: boolean;
  readonly atende: (banca: BancaDeAvaliacaoDto) => boolean;
  readonly rota: (local: LocalDaBancaDeAvaliacao) => string[];
  /** Por que a chamada não permite assumir, quando a API diz que não permite. */
  readonly motivoDeNaoPermitir: (
    conduz: boolean,
    comecaEm: string | null | undefined,
    agora: Date,
  ) => string;
}

const SEM_PERMISSAO_PARA_ASSUMIR = 'Os cadastros desta chamada ainda não podem ser assumidos.';
const SEM_ESCOLHA = 'Nesta banca quem avalia não escolhe os cadastros.';

/** O que fazer na banca em que quem avalia não escolhe os cadastros, conforme quem lê. */
export function textoDeQuemNaoEscolhe(conduz: boolean): string {
  const providencia = conduz
    ? 'Você pode atribuir este cadastro na lista de cadastros da banca.'
    : 'Peça a atribuição à presidência.';
  return `${SEM_ESCOLHA} ${providencia}`;
}

/** Quem decide é `permiteAssumir`; a data só escolhe como explicar a recusa. */
function naAnalise(conduz: boolean, comecaEm: string | null | undefined, agora: Date): string {
  if (comecaEm === undefined) return SEM_PERMISSAO_PARA_ASSUMIR;
  if (comecaEm === null || comecaEm <= hojeNoFusoInstitucional(agora)) {
    return textoDeQuemNaoEscolhe(conduz);
  }
  return `A análise dos cadastros desta chamada ainda não começou. Ela começa em ${formatarDataBr(comecaEm)}.`;
}

/** Na pré-análise a API não diz qual dos dois motivos vale. */
function naPreAnalise(conduz: boolean): string {
  const motivo =
    'Os cadastros desta chamada não podem ser assumidos agora: ou o prazo de envio já terminou, ou nesta banca quem avalia não escolhe os cadastros.';
  // Depois do prazo a API não atribui o cadastro livre.
  return conduz
    ? `${motivo} Se o prazo de envio ainda não terminou, você pode atribuir este cadastro na lista de cadastros da banca.`
    : motivo;
}

export const ANALISE_DOCUMENTAL: TrabalhoDaBanca = {
  titulo: null,
  segmento: SEGMENTO_DA_ANALISE,
  emAndamento: 'em análise',
  rotuloEmAndamento: 'Em análise',
  nomeDaLista: 'Cadastros da banca',
  reexamina: true,
  distribui: true,
  seAssume: true,
  atende: fazAnalisePorUmaPessoa,
  rota: rotaDaAnaliseDocumental,
  motivoDeNaoPermitir: naAnalise,
};

export const PRE_ANALISE: TrabalhoDaBanca = {
  titulo: 'Pré-análise dos documentos',
  segmento: SEGMENTO_DA_PRE_ANALISE,
  emAndamento: 'em pré-análise',
  rotuloEmAndamento: 'Em pré-análise',
  nomeDaLista: 'Cadastros para pré-análise',
  reexamina: false,
  distribui: true,
  seAssume: true,
  atende: ehBancaDePreAnalise,
  rota: rotaDaPreAnalise,
  motivoDeNaoPermitir: naPreAnalise,
};

export const VOTACAO_DA_BANCA: TrabalhoDaBanca = {
  titulo: null,
  segmento: SEGMENTO_DA_VOTACAO,
  emAndamento: 'em análise',
  rotuloEmAndamento: 'Em análise',
  nomeDaLista: 'Cadastros da banca',
  reexamina: false,
  distribui: false,
  seAssume: false,
  atende: decidePorVotacao,
  rota: rotaDaVotacao,
  motivoDeNaoPermitir: naAnalise,
};

/** Presidência e vice conduzem a banca que distribui: veem e atribuem os cadastros dela. */
export function podeConduzir(
  trabalho: TrabalhoDaBanca,
  resumo: ResumoDosCadastrosDaBancaDto | null | undefined,
): boolean {
  return trabalho.distribui && resumo?.podeConduzir === true;
}

/** O trabalho da rota em tela; sem indicação, a análise documental. */
export const TRABALHO_DA_BANCA = new InjectionToken<TrabalhoDaBanca>('trabalho da banca', {
  providedIn: 'root',
  factory: () => ANALISE_DOCUMENTAL,
});
