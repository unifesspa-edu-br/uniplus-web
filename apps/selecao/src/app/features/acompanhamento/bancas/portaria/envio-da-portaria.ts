import type { HttpContext } from '@angular/common/http';
import type { PedidoIncerto } from '@uniplus/shared-core/http';
import type {
  LocalDaPortaria,
  PedidoDePortaria,
  PortariaDto,
  PortariasApi,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import type {
  PedidosDaPortaria,
  PedidosDasPortarias,
  RetidoDaCorrecao,
} from './pedidos-da-portaria';

/** O que a janela precisa de um envio, seja o cadastro, seja a correção de uma portaria. */
export interface EnvioDaPortaria {
  readonly pedido: PedidoIncerto<PedidoDePortaria> | PedidoIncerto<RetidoDaCorrecao>;
  /** O envio anterior sem resposta, para a tela o mostrar de novo; o cadastro não tem revisão. */
  pendente(): RetidoDaCorrecao | null;
  /** Manda os dados digitados, ou repete o envio anterior quando ele ficou sem resposta. */
  enviar(digitados: () => PedidoDePortaria): Promise<boolean>;
}

/** O cadastro grava uma portaria nova, que ainda não tem revisão. */
function semRevisao(dados: PedidoDePortaria | null): RetidoDaCorrecao | null {
  return dados === null ? null : { dados, revisao: '' };
}

export function envioDeOutraPortaria(
  api: PortariasApi,
  processoId: string,
  { cadastro }: PedidosDasPortarias,
): EnvioDaPortaria {
  return {
    pedido: cadastro,
    pendente: () => semRevisao(cadastro.pendente()),
    enviar: (digitados) => {
      const dados = cadastro.retido() ?? digitados();
      const chamar = (contexto: HttpContext) => api.cadastrar(processoId, dados, contexto);
      return cadastro.enviar(dados, dados, chamar);
    },
  };
}

function corrigirCom(
  api: PortariasApi,
  local: LocalDaPortaria,
  { dados, revisao }: RetidoDaCorrecao,
) {
  return (contexto: HttpContext) => api.corrigir(local, dados, revisao, contexto);
}

/** A revisão é a da leitura que preencheu a janela, também na repetição do envio. */
export function envioDaCorrecao(
  api: PortariasApi,
  local: LocalDaPortaria,
  revisaoLida: () => string,
  { correcao }: PedidosDaPortaria,
): EnvioDaPortaria {
  return {
    pedido: correcao,
    pendente: () => correcao.pendente(),
    enviar: (digitados) => {
      const retido = correcao.retido() ?? { dados: digitados(), revisao: revisaoLida() };
      return correcao.enviar(retido, retido, corrigirCom(api, local, retido));
    },
  };
}

export interface PortariaParaCorrigir {
  readonly portaria: PortariaDto;
  readonly revisao: string;
}

/** Sem as pessoas, que a correção não usa. `null` sem a revisão: nada se grava por cima. */
export async function lerPortariaParaCorrigir(
  api: PortariasApi,
  local: LocalDaPortaria,
): Promise<PortariaParaCorrigir | null> {
  const resposta = await firstValueFrom(api.obter(local));
  if (!resposta.ok) return null;
  const revisao = resposta.headers.get('ETag');
  if (revisao === null) return null;
  const { id, numero, data, analises, quantidadeDePessoas, numeroEDataPodemMudar } = resposta.data;
  const portaria = { id, numero, data, analises, quantidadeDePessoas, numeroEDataPodemMudar };
  return { portaria, revisao };
}
