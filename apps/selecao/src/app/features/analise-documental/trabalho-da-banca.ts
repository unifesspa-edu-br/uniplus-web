import { InjectionToken } from '@angular/core';
import type { BancaDeAvaliacaoDto, LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { ehBancaDePreAnalise } from '../../acesso/capacidades-na-banca';
import {
  rotaDaAnaliseDocumental,
  rotaDaPreAnalise,
  SEGMENTO_DA_ANALISE,
  SEGMENTO_DA_PRE_ANALISE,
} from './rota-da-analise-documental';

/** O que muda na lista de cadastros conforme o que a banca faz com eles. */
export interface TrabalhoDaBanca {
  readonly titulo: string;
  readonly segmento: string;
  /** Como as frases dizem o cadastro que está com alguém: «2 cadastros em análise». */
  readonly emAndamento: string;
  readonly rotuloEmAndamento: string;
  readonly nomeDaLista: string;
  /** Se esta tela atribui e redistribui os cadastros. */
  readonly distribui: boolean;
  readonly atende: (banca: BancaDeAvaliacaoDto) => boolean;
  readonly rota: (local: LocalDaBancaDeAvaliacao) => string[];
  /** Por que a chamada não permite assumir, quando a API diz que não permite. */
  readonly motivoDeNaoPermitir: (fimDoEnvio: string | null | undefined, agora: Date) => string;
}

const SEM_PERMISSAO_PARA_ASSUMIR = 'Os cadastros desta chamada ainda não podem ser assumidos.';
const SEM_ESCOLHA = 'Nesta banca quem avalia não escolhe os cadastros.';

/** A análise começa depois do fim do prazo de envio. */
function naAnalise(fimDoEnvio: string | null | undefined, agora: Date): string {
  if (!fimDoEnvio) return SEM_PERMISSAO_PARA_ASSUMIR;
  if (agora >= new Date(fimDoEnvio)) return `${SEM_ESCOLHA} Peça a atribuição à presidência.`;
  const momento = formatarDataBr(fimDoEnvio, 'datetime');
  return `O prazo de envio desta chamada ainda não terminou. Os cadastros não podem ser assumidos antes de ${momento}, horário de Belém.`;
}

/** Na pré-análise a API não diz qual dos dois motivos vale. */
function naPreAnalise(): string {
  return 'Os cadastros desta chamada não podem ser assumidos agora: ou o prazo de envio já terminou, ou nesta banca quem avalia não escolhe os cadastros.';
}

export const ANALISE_DOCUMENTAL: TrabalhoDaBanca = {
  titulo: 'Análise documental',
  segmento: SEGMENTO_DA_ANALISE,
  emAndamento: 'em análise',
  rotuloEmAndamento: 'Em análise',
  nomeDaLista: 'Cadastros para análise documental',
  distribui: true,
  atende: (banca) => !ehBancaDePreAnalise(banca),
  rota: rotaDaAnaliseDocumental,
  motivoDeNaoPermitir: naAnalise,
};

export const PRE_ANALISE: TrabalhoDaBanca = {
  titulo: 'Pré-análise dos documentos',
  segmento: SEGMENTO_DA_PRE_ANALISE,
  emAndamento: 'em pré-análise',
  rotuloEmAndamento: 'Em pré-análise',
  nomeDaLista: 'Cadastros para pré-análise',
  distribui: false,
  atende: ehBancaDePreAnalise,
  rota: rotaDaPreAnalise,
  motivoDeNaoPermitir: naPreAnalise,
};

/** O trabalho da rota em tela; sem indicação, a análise documental. */
export const TRABALHO_DA_BANCA = new InjectionToken<TrabalhoDaBanca>('trabalho da banca', {
  providedIn: 'root',
  factory: () => ANALISE_DOCUMENTAL,
});
