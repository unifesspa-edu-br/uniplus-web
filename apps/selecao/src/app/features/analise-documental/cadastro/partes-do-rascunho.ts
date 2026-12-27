import { computed } from '@angular/core';
import type {
  CadastroAbertoDto,
  GravacaoDoRascunhoDto,
  MarcacaoDaConferenciaDto,
  ParecerPreliminarDoRascunhoDto,
  PedidoNoRascunhoDto,
  RespostaDaConferencia,
} from '@uniplus/shared-data/selecao';

import { MudancasPorGravar, type Mudancas, type PorChave } from './mudancas-por-gravar';
import { chaveDoItem, itemDoPedido, itemDoPonto, pontosDoCadastro } from './pontos-do-cadastro';
import { mesmoMotivoETexto } from './mesmo-motivo-e-texto';
import type { DesfechoSemGravacao } from './recusas-do-rascunho';

/** As partes que mudaram, como vão no envio. */
export type CorpoDoEnvio = Omit<GravacaoDoRascunhoDto, 'versaoDasMarcacoes'>;

export function mesmoPedido(a: PedidoNoRascunhoDto, b: PedidoNoRascunhoDto): boolean {
  return mesmoMotivoETexto(a.motivoId, a.explicacao, b.motivoId, b.explicacao);
}

/** O cadastro tem um parecer só: a parte dele tem sempre esta chave. */
export const CHAVE_DO_PARECER = 'parecer';

export function mesmoParecer(
  a: ParecerPreliminarDoRascunhoDto,
  b: ParecerPreliminarDoRascunhoDto,
): boolean {
  return mesmoMotivoETexto(a.motivoId, a.texto, b.motivoId, b.texto);
}

function parecerGravado(cadastro: CadastroAbertoDto): PorChave<ParecerPreliminarDoRascunhoDto> {
  const parecer = cadastro.rascunhoDaConferencia?.parecerPreliminar;
  return parecer ? { [CHAVE_DO_PARECER]: parecer } : {};
}

function pedidosGravados(cadastro: CadastroAbertoDto): PorChave<PedidoNoRascunhoDto> {
  const pedidos = cadastro.rascunhoDaConferencia?.pedidos ?? [];
  return Object.fromEntries(
    pedidos.map(({ motivoId, explicacao, ...lido }) => [
      chaveDoItem(lido),
      { ...itemDoPedido(lido), motivoId, ...(explicacao ? { explicacao } : {}) },
    ]),
  );
}

function comoMarcacoes(
  mudancas: Mudancas<RespostaDaConferencia>,
): readonly MarcacaoDaConferenciaDto[] {
  return Object.entries(mudancas).map(([chave, resposta]) => ({ chave, resposta }));
}

function chavesDosPontos(cadastro: CadastroAbertoDto): readonly string[] {
  const itens = pontosDoCadastro(cadastro).map(itemDoPonto);
  return itens.flatMap((doPonto) => (doPonto ? [chaveDoItem(doPonto)] : []));
}

/** O que se grava em um rascunho, cada parte com as mudanças dela, no formato que a API recebe. */
export class PartesDoRascunho {
  readonly marcacoes = new MudancasPorGravar<RespostaDaConferencia>();
  readonly pedidos = new MudancasPorGravar<PedidoNoRascunhoDto>(mesmoPedido);
  readonly parecer = new MudancasPorGravar<ParecerPreliminarDoRascunhoDto>(mesmoParecer);
  private readonly todas = [this.marcacoes, this.pedidos, this.parecer];
  private envioSemResposta = false;

  readonly pendente = computed(() => this.todas.some((parte) => parte.pendente()));
  readonly temFalha = computed(() => this.todas.some((parte) => parte.temFalha()));

  readonly quantosSemItem = computed(() =>
    this.todas.reduce((total, parte) => total + Object.keys(parte.semItem()).length, 0),
  );

  /**
   * Recebe o que o servidor tem. Responde se o que mudou nele veio do envio desta aba que ficou sem
   * resposta, e só dele.
   */
  receberGravado(cadastro: CadastroAbertoDto): boolean {
    const comoEsperado = [
      this.receberMarcacoes(cadastro),
      this.receberPedidos(cadastro),
      this.parecer.receberGravado(parecerGravado(cadastro), new Set([CHAVE_DO_PARECER])),
    ];
    const veioDaqui = this.envioSemResposta && comoEsperado.every(Boolean);
    this.envioSemResposta = false;
    return veioDaqui;
  }

  /** Nulo quando não há o que enviar agora. */
  comecarEnvio(): CorpoDoEnvio | null {
    const marcacoes = comoMarcacoes(this.marcacoes.comecarEnvio());
    const corpo = {
      ...(marcacoes.length > 0 ? { marcacoes } : {}),
      ...this.pedidosDoEnvio(),
      ...this.parecerDoEnvio(),
    };
    return Object.keys(corpo).length > 0 ? corpo : null;
  }

  confirmarEnvio(): void {
    this.todas.forEach((parte) => parte.confirmarEnvio());
  }

  receberDesfecho(desfecho: DesfechoSemGravacao): void {
    if (desfecho.tipo === 'recusar') {
      this.marcacoes.recusarEnvio(desfecho.falhas.marcacoes);
      this.pedidos.recusarEnvio(desfecho.falhas.pedidos);
      this.parecer.recusarEnvio(desfecho.falhas.parecer);
    } else if (desfecho.tipo === 'parar') {
      this.pararTudo(desfecho.motivo);
    } else {
      this.envioSemResposta = true;
      this.todas.forEach((parte) => parte.esperarLeitura(desfecho.motivo));
    }
  }

  pararTudo(motivo: string): void {
    this.todas.forEach((parte) => parte.pararTudo(motivo));
  }

  permitirOQueFalhou(): void {
    this.todas.forEach((parte) => parte.permitirOQueFalhou());
  }

  confirmarTudo(): void {
    this.todas.forEach((parte) => parte.confirmarTudo());
  }

  descartar(): void {
    this.envioSemResposta = false;
    this.todas.forEach((parte) => parte.descartar());
  }

  private receberMarcacoes({ itensDeConferencia: itens }: CadastroAbertoDto): boolean {
    const respostas = Object.fromEntries(
      itens.map(({ chave, resposta }) => [chave, resposta ?? undefined]),
    );
    return this.marcacoes.receberGravado(respostas, new Set(itens.map(({ chave }) => chave)));
  }

  private receberPedidos(cadastro: CadastroAbertoDto): boolean {
    const pedidos = pedidosGravados(cadastro);
    const existentes = [...chavesDosPontos(cadastro), ...Object.keys(pedidos)];
    return this.pedidos.receberGravado(pedidos, new Set(existentes));
  }

  private parecerDoEnvio(): Pick<CorpoDoEnvio, 'parecerPreliminar'> {
    const parecer = this.parecer.comecarEnvio()[CHAVE_DO_PARECER];
    return parecer === undefined ? {} : { parecerPreliminar: parecer };
  }

  private pedidosDoEnvio(): Pick<CorpoDoEnvio, 'pedidos' | 'pedidosRetirados'> {
    const mudancas = Object.entries(this.pedidos.comecarEnvio());
    const gravados = this.pedidos.gravado();
    const pedidos = mudancas.flatMap(([, pedido]) => (pedido ? [pedido] : []));
    const pedidosRetirados = mudancas.flatMap(([chave, pedido]) => {
      const gravado = gravados[chave];
      return !pedido && gravado ? [itemDoPedido(gravado)] : [];
    });
    return {
      ...(pedidos.length > 0 ? { pedidos } : {}),
      ...(pedidosRetirados.length > 0 ? { pedidosRetirados } : {}),
    };
  }
}
