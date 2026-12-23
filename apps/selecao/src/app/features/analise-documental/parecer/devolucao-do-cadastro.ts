import { Injectable, computed, inject, signal } from '@angular/core';
import { ParecerDaBancaApi, type LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '../../../envio-de-comando/causas-da-recusa';
import { PedidoIncerto } from '../../../envio-de-comando/pedido-incerto';

export interface DevolucaoAEnviar {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly etag: string;
  readonly justificativa: string;
}

export type DesfechoDaDevolucao = 'devolvido' | 'recusado' | 'sem-confirmacao';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    'avaliacao.precondicao_falhou':
      'O cadastro mudou depois que você o abriu. Confira o parecer antes de devolver.',
  },
};

/** O envio da devolução: um por vez, repetido com a mesma chave enquanto não houver confirmação. */
@Injectable()
export class DevolucaoDoCadastro {
  private readonly api = inject(ParecerDaBancaApi);
  private readonly pedido = new PedidoIncerto<DevolucaoAEnviar>(() => 'devolução');
  private geracao = 0;
  /** A justificativa escrita no diálogo aberto e ainda não enviada. */
  readonly temJustificativaDigitada = signal(false);
  readonly enviando = this.pedido.envio.enviando;
  readonly semConfirmacao = this.pedido.retido;
  readonly aviso = this.pedido.aviso;
  readonly recusa = computed(() =>
    recusaVista(
      this.pedido.envio.recusa(),
      { 'avaliacao.justificativa_invalida': 'justificativa' },
      TABELA,
    ),
  );

  async devolver(devolucao: DevolucaoAEnviar): Promise<DesfechoDaDevolucao | null> {
    if (this.enviando()) return null;
    const geracao = this.geracao;
    const comando = { pedido: { justificativa: devolucao.justificativa }, etag: devolucao.etag };
    const aceito = await this.pedido.enviar(devolucao, devolucao, (contexto) =>
      this.api.devolver(devolucao.local, devolucao.avaliacaoId, comando, contexto),
    );
    if (geracao !== this.geracao) return null;
    if (this.pedido.envio.incerta()) return 'sem-confirmacao';
    return aceito ? 'devolvido' : 'recusado';
  }

  descartar(): void {
    this.geracao += 1;
    this.temJustificativaDigitada.set(false);
    this.pedido.descartar();
  }
}
