import type { HttpContext } from '@angular/common/http';
import type { PedidoIncerto } from '@uniplus/shared-core/http';
import type {
  CadastroDasBancasApi,
  LocalDaBanca,
  PedidoDeBancaCadastrada,
} from '@uniplus/shared-data/selecao';

import type { PedidosDaBanca, RetidoDaAlteracao } from '../pedidos-incertos-da-composicao';
import type { BancaParaAlterar } from './banca-para-alterar';

/** O que a janela precisa de um envio, seja o cadastro de outra banca, seja a alteração de uma. */
export interface EnvioDoCadastro {
  readonly pedido: PedidoIncerto<PedidoDeBancaCadastrada> | PedidoIncerto<RetidoDaAlteracao>;
  /** Os dados do envio anterior sem resposta, para a tela os mostrar de novo. */
  dadosPendentes(): PedidoDeBancaCadastrada | null;
  /** Manda os dados digitados, ou repete o envio anterior quando ele ficou sem resposta. */
  enviar(digitados: () => PedidoDeBancaCadastrada): Promise<boolean>;
}

export function envioDeOutraBanca(
  api: CadastroDasBancasApi,
  analise: LocalDaBanca,
  { cadastro }: PedidosDaBanca,
): EnvioDoCadastro {
  return {
    pedido: cadastro,
    dadosPendentes: () => cadastro.pendente(),
    enviar: (digitados) => {
      const dados = cadastro.retido() ?? digitados();
      const chamar = (contexto: HttpContext) => api.cadastrar(analise, dados, contexto);
      return cadastro.enviar(dados, dados, chamar);
    },
  };
}

function alterarCom(
  api: CadastroDasBancasApi,
  local: LocalDaBanca,
  { dados, revisao }: RetidoDaAlteracao,
) {
  return (contexto: HttpContext) => api.alterar(local, dados, revisao, contexto);
}

export function envioDaAlteracao(
  api: CadastroDasBancasApi,
  banca: BancaParaAlterar,
  { alteracao }: PedidosDaBanca,
): EnvioDoCadastro {
  return {
    pedido: alteracao,
    dadosPendentes: () => alteracao.pendente()?.dados ?? null,
    enviar: (digitados) => {
      const retido = alteracao.retido() ?? { dados: digitados(), revisao: banca.revisao };
      return alteracao.enviar(retido, retido, alterarCom(api, banca.local, retido));
    },
  };
}
