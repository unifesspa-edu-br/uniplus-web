import { Injectable, computed, inject, signal } from '@angular/core';
import {
  CadastrosDaBancaApi,
  type LocalDaBancaDeAvaliacao,
  type PedidoDeAtribuicaoDeCadastrosDto,
} from '@uniplus/shared-data/selecao';

import { PedidoIncerto } from '../../envio-de-comando/pedido-incerto';
import { MarcacaoDeCadastros, type CadastroMarcado } from './marcacao-de-cadastros';
import type { OpcaoDeDestino } from './opcoes-de-destino';
import { recusaDaAtribuicao } from './recusas-da-atribuicao';
import { quantidadeDeCadastros } from './regras-para-assumir';

export interface PedidoDaAtribuicao {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly cadastros: readonly CadastroMarcado[];
  readonly destino: OpcaoDeDestino;
  readonly justificativa: string;
}

export type DesfechoDaAtribuicao = 'atribuido' | 'recusado' | 'sem-confirmacao';

function corpoDoPedido(pedido: PedidoDaAtribuicao): PedidoDeAtribuicaoDeCadastrosDto {
  return {
    avaliacaoIds: pedido.cadastros.map((cadastro) => cadastro.avaliacaoId),
    designacaoId: pedido.destino.value,
    justificativa: pedido.justificativa,
  };
}

function identificacaoDoPedido({ cadastros, destino }: PedidoDaAtribuicao): string {
  return `${quantidadeDeCadastros(cadastros.length)} para ${destino.label}`;
}

export function textoDaAtribuicao({ cadastros, destino }: PedidoDaAtribuicao): string {
  const pessoa = destino.nome ? `a ${destino.nome}` : 'à pessoa escolhida';
  const atribuidos = cadastros.length === 1 ? 'atribuído' : 'atribuídos';
  return `${quantidadeDeCadastros(cadastros.length)} ${atribuidos} ${pessoa}.`;
}

/** O envio da atribuição: um por vez, repetido com a mesma chave enquanto não houver confirmação. */
@Injectable()
export class AtribuicaoDeCadastros {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly marcacao = inject(MarcacaoDeCadastros);
  private readonly pedido = new PedidoIncerto(identificacaoDoPedido);
  private readonly ultimoEnviado = signal<PedidoDaAtribuicao | null>(null);
  private readonly pendenteDeConfirmacao = signal<PedidoDaAtribuicao | null>(null);
  private geracao = 0;
  readonly semConfirmacao = this.pendenteDeConfirmacao.asReadonly();
  readonly enviando = this.pedido.envio.enviando;
  readonly aviso = this.pedido.aviso;
  readonly recusa = computed(() =>
    recusaDaAtribuicao(this.pedido.envio.recusa(), (posicao) => this.cadastroNaPosicao(posicao)),
  );

  /** `null` quando não há desfecho a mostrar: já havia um envio em curso, ou a banca mudou. */
  async atribuir(pedido: PedidoDaAtribuicao): Promise<DesfechoDaAtribuicao | null> {
    if (this.enviando()) return null;
    const geracao = this.geracao;
    this.ultimoEnviado.set(pedido);
    const corpo = corpoDoPedido(pedido);
    const chave = { local: pedido.local, ...corpo };
    const aceito = await this.pedido.enviar(pedido, chave, (contexto) =>
      this.api.atribuir(pedido.local, corpo, contexto),
    );
    return geracao === this.geracao ? this.concluir(pedido, aceito) : null;
  }

  descartar(): void {
    this.geracao += 1;
    this.ultimoEnviado.set(null);
    this.pendenteDeConfirmacao.set(null);
    this.pedido.descartar();
  }

  private concluir(pedido: PedidoDaAtribuicao, aceito: boolean): DesfechoDaAtribuicao {
    const incerta = this.pedido.envio.incerta();
    this.pendenteDeConfirmacao.set(incerta ? pedido : null);
    if (incerta) return 'sem-confirmacao';
    return aceito ? 'atribuido' : 'recusado';
  }

  /** A linha muda numa releitura: vale a atual, e a do envio para o cadastro que saiu da lista. */
  private cadastroNaPosicao(posicao: number): string | null {
    const enviado = this.ultimoEnviado()?.cadastros[posicao];
    if (!enviado) return null;
    const atual = this.marcacao
      .marcados()
      .find((cadastro) => cadastro.avaliacaoId === enviado.avaliacaoId);
    return (atual ?? enviado).descricao;
  }
}
