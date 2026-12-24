import { InjectionToken } from '@angular/core';
import type { BancaDeAvaliacaoDto, LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

import { decidePorVotacao, fazAnalisePorUmaPessoa } from '../../acesso/capacidades-na-banca';
import {
  rotaDaAnaliseDocumental,
  rotaDaVotacao,
  SEGMENTO_DA_ANALISE,
  SEGMENTO_DA_VOTACAO,
} from './rota-da-analise-documental';

/** O que muda na lista de cadastros conforme o que a banca faz com eles. */
export interface TrabalhoDaBanca {
  readonly segmento: string;
  /** Se esta tela atribui e redistribui os cadastros. */
  readonly distribui: boolean;
  /** Sem assumir, todo integrante vê todos os cadastros, e nenhum fica com uma só pessoa. */
  readonly seAssume: boolean;
  readonly atende: (banca: BancaDeAvaliacaoDto) => boolean;
  readonly rota: (local: LocalDaBancaDeAvaliacao) => string[];
}

export const ANALISE_DOCUMENTAL: TrabalhoDaBanca = {
  segmento: SEGMENTO_DA_ANALISE,
  distribui: true,
  seAssume: true,
  atende: fazAnalisePorUmaPessoa,
  rota: rotaDaAnaliseDocumental,
};

export const VOTACAO_DA_BANCA: TrabalhoDaBanca = {
  segmento: SEGMENTO_DA_VOTACAO,
  distribui: false,
  seAssume: false,
  atende: decidePorVotacao,
  rota: rotaDaVotacao,
};

/** O trabalho da rota em tela; sem indicação, a análise documental. */
export const TRABALHO_DA_BANCA = new InjectionToken<TrabalhoDaBanca>('trabalho da banca', {
  providedIn: 'root',
  factory: () => ANALISE_DOCUMENTAL,
});
