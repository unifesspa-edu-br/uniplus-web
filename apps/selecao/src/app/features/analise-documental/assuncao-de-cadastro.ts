import { Injectable, computed, inject, signal } from '@angular/core';
import { CadastrosDaBancaApi, type LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '../../envio-de-comando/causas-da-recusa';
import { PedidoIncerto } from '../../envio-de-comando/pedido-incerto';

export interface CadastroEmAssuncao {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly descricao: string;
}

export type DesfechoDaAssuncao = 'assumido' | 'recusado' | 'sem-confirmacao';

export const TABELA_DE_RECUSAS_DA_ASSUNCAO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.avaliacao.'],
  textos: {
    // O texto da API manda atualizar a lista, o que a tela já faz sozinha.
    ja_atribuida: 'Este cadastro já está com uma pessoa avaliadora.',
    atribuicao_mudou: 'A atribuição deste cadastro mudou durante a operação.',
  },
};

/** O envio de «Assumir»: um por vez, repetido com a mesma chave enquanto não houver confirmação. */
@Injectable()
export class AssuncaoDeCadastro {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly pedido = new PedidoIncerto<CadastroEmAssuncao>((cadastro) => cadastro.descricao);
  private readonly pendenteDeConfirmacao = signal<CadastroEmAssuncao | null>(null);
  private geracao = 0;
  readonly semConfirmacao = this.pendenteDeConfirmacao.asReadonly();
  readonly enviando = this.pedido.envio.enviando;
  readonly aviso = this.pedido.aviso;
  readonly recusa = computed(() =>
    recusaVista(this.pedido.envio.recusa(), {}, TABELA_DE_RECUSAS_DA_ASSUNCAO),
  );

  /** `null` quando não há desfecho a mostrar: já havia um envio em curso, ou a banca mudou. */
  async assumir(cadastro: CadastroEmAssuncao): Promise<DesfechoDaAssuncao | null> {
    if (this.enviando()) return null;
    const geracao = this.geracao;
    const corpo = { ...cadastro.local, avaliacaoId: cadastro.avaliacaoId };
    const aceito = await this.pedido.enviar(cadastro, corpo, (contexto) =>
      this.api.assumir(cadastro.local, cadastro.avaliacaoId, contexto),
    );
    return geracao === this.geracao ? this.concluir(cadastro, aceito) : null;
  }

  descartar(): void {
    this.geracao += 1;
    this.pendenteDeConfirmacao.set(null);
    this.pedido.descartar();
  }

  private concluir(cadastro: CadastroEmAssuncao, aceito: boolean): DesfechoDaAssuncao {
    const incerta = this.pedido.envio.incerta();
    this.pendenteDeConfirmacao.set(incerta ? cadastro : null);
    if (incerta) return 'sem-confirmacao';
    return aceito ? 'assumido' : 'recusado';
  }
}
