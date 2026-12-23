import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { Injectable, computed, inject } from '@angular/core';
import {
  CadastrosDaBancaApi,
  type CadastrosAtribuidosDto,
  type LocalDaBancaDeAvaliacao,
  type PedidoDeAtribuicaoDeCadastrosDto,
} from '@uniplus/shared-data/selecao';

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
  const atribuidos = cadastros.length === 1 ? 'atribuído' : 'atribuídos';
  return `${quantidadeDeCadastros(cadastros.length)} ${atribuidos} ${destino.paraQuem}.`;
}

/** O ato de atribuir ou redistribuir e o que dizer das recusas dele. */
@Injectable()
export class AtribuicaoDeCadastros {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly marcacao = inject(MarcacaoDeCadastros);
  readonly envio = new EnvioComDesfecho<PedidoDaAtribuicao, CadastrosAtribuidosDto>({
    chamar: (pedido, contexto) => this.api.atribuir(pedido.local, corpoDoPedido(pedido), contexto),
    identificar: identificacaoDoPedido,
    conteudoDaChave: (pedido) => ({ local: pedido.local, ...corpoDoPedido(pedido) }),
  });
  readonly recusa = computed(() =>
    recusaDaAtribuicao(this.envio.recusa(), (posicao) => this.cadastroNaPosicao(posicao)),
  );

  /** A linha muda numa releitura: vale a atual, e a do envio para o cadastro que saiu da lista. */
  private cadastroNaPosicao(posicao: number): string | null {
    const enviado = this.envio.enviado()?.cadastros[posicao];
    if (!enviado) return null;
    const atual = this.marcacao
      .marcados()
      .find((cadastro) => cadastro.avaliacaoId === enviado.avaliacaoId);
    return (atual ?? enviado).descricao;
  }
}
