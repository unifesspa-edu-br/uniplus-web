import { Injectable, computed, inject, signal } from '@angular/core';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  ParecerDaBancaApi,
  type ComandoSobreAPreAnalise,
  type PedidoDeDevolucaoDaPreAnaliseDto,
  type PreAnaliseDevolvidaDto,
} from '@uniplus/shared-data/selecao';
import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';

export type DevolucaoDaPreAnaliseAEnviar =
  ComandoSobreAPreAnalise<PedidoDeDevolucaoDaPreAnaliseDto>;

export const PRE_ANALISE_DEVOLVIDA =
  'Pré-análise devolvida. Quem a concluiu precisa concluir de novo.';
export const DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA =
  'A devolução da pré-análise pode já ter sido registrada.';
export const DEVOLUCAO_DA_PRE_ANALISE_SEM_ACESSO =
  'Não foi possível confirmar a devolução da pré-análise, porque você não tem mais acesso a este cadastro.';

const SEM_VERSAO =
  'Não foi possível conferir qual versão da pré-análise você estava vendo. Confira e envie de novo.';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    'avaliacao.precondicao_falhou':
      'A pré-análise mudou depois que você a abriu. Confira a situação e o prazo antes de confirmar de novo.',
    'avaliacao.precondicao_requerida': SEM_VERSAO,
    precondicao_malformada: SEM_VERSAO,
  },
};

/** O ato de devolver uma pré-análise, o que dizer das recusas dele e a justificativa em escrita. */
@Injectable()
export class DevolucaoDaPreAnalise {
  private readonly api = inject(ParecerDaBancaApi);
  readonly envio = new EnvioComDesfecho<DevolucaoDaPreAnaliseAEnviar, PreAnaliseDevolvidaDto>({
    chamar: (comando, contexto) => this.api.devolverPreAnalise(comando, contexto),
    identificar: () => 'devolução da pré-análise',
  });
  /** A pré-análise do diálogo. */
  readonly escolhida = signal<string | null>(null);
  /** A justificativa do diálogo; continua aqui quando é a tela que o fecha. */
  readonly rascunho = signal('');
  /** A pré-análise cuja devolução ficou sem confirmação; nulo quando nenhuma ficou. */
  readonly pendente = computed(() => this.envio.semConfirmacao()?.preAnaliseId ?? null);
  /** Enviada ou sem confirmação, a devolução pode estar gravada. */
  readonly talvezRegistrada = computed(() => this.envio.enviando() || this.pendente() !== null);
  /** O que está a caminho da API não se conta como perdido. */
  readonly temJustificativaPorEnviar = computed(
    () => !this.talvezRegistrada() && this.rascunho().trim() !== '',
  );
  /** A recusa de uma repetição não diz se o primeiro envio foi gravado. */
  readonly repeticaoRecusada = computed(
    () => this.envio.recusa() !== null && this.pendente() === null && this.envio.semDesfecho(),
  );
  readonly recusa = computed(() =>
    recusaVista(
      comTextoDaPermissao(this.envio.recusa()),
      { 'avaliacao.justificativa_invalida': 'justificativa' },
      TABELA,
    ),
  );

  descartar(): void {
    this.escolhida.set(null);
    this.rascunho.set('');
    this.envio.descartar();
  }
}
