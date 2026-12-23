import { Injectable, inject } from '@angular/core';
import { isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  type AlvoDaDecisao,
  type DecidirConflitoDoRetornoDoInepRequest,
  type DecisaoVigenteDoConflitoDto,
  type EscopoDaEdicaoDoEnem,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';
import { MudancasNaImportacao } from './fim-da-importacao/mudancas-na-importacao';
import { NotasDoEnemDoProcesso, mesmoEscopo } from './notas-do-enem-do-processo.service';
import { explicarRecusa, falhaIncerta, type RecusaExplicada } from './recusas-do-enem';

export interface PedidoDeDecisao {
  readonly escopo: EscopoDaEdicaoDoEnem;
  readonly alvo: AlvoDaDecisao;
  readonly numeroDaLinha: number;
  readonly justificativa: string | null;
  readonly aoAceitar: (numeroDaLinha: number) => void;
}

export type ResultadoDaDecisao =
  | { estado: 'registrada' }
  | { estado: 'recusada'; recusa: RecusaExplicada }
  | { estado: 'ignorada' };

@Injectable()
export class DecisaoDoConflito {
  private readonly api = inject(NotasDoEnemApi);
  private readonly notas = inject(NotasDoEnemDoProcesso);
  private readonly mudancas = inject(MudancasNaImportacao);

  async registrar(pedido: PedidoDeDecisao): Promise<ResultadoDaDecisao> {
    const id = identificadorDoPedido(pedido);
    if (!this.notas.pedidosDeDecisao.iniciar(id)) return { estado: 'ignorada' };
    try {
      return await this.pedir(pedido, id);
    } finally {
      this.notas.pedidosDeDecisao.liberar(id);
    }
  }

  private async pedir(pedido: PedidoDeDecisao, id: string): Promise<ResultadoDaDecisao> {
    const corpo = { numeroDaLinha: pedido.numeroDaLinha, justificativa: pedido.justificativa };
    const chave = this.notas.pedidosDeDecisao.chaveDe(id);
    if (chave.pendente && !mesmoCorpo(chave.corpoPendente, corpo)) {
      chave.descartar({ esquecerPendente: true });
    }
    const resultado = await firstValueFrom(
      this.api.decidirConflito(pedido.escopo, pedido.alvo, corpo, chave.contexto()),
    );
    this.notas.pedidosDeDecisao.concluir(id, resultado, corpo);
    this.mudancas.registrar(resultado);
    return this.aplicar(pedido, resultado);
  }

  private async aplicar(
    pedido: PedidoDeDecisao,
    resultado: ApiResult<DecisaoVigenteDoConflitoDto>,
  ): Promise<ResultadoDaDecisao> {
    if (!mesmoEscopo(this.notas.escolhidoDeRetorno(), pedido.escopo)) return { estado: 'ignorada' };
    if (isApiOk(resultado)) {
      pedido.aoAceitar(resultado.data.numeroDaLinha);
      await this.notas.conflitosDaEdicao.ler();
      return { estado: 'registrada' };
    }
    const recusa = explicarRecusa(resultado.problem, 'decisao');
    if (recusa.relerConflitos || falhaIncerta(resultado.problem))
      await this.notas.conflitosDaEdicao.ler();
    return { estado: 'recusada', recusa };
  }
}

function mesmoCorpo(retido: unknown, novo: DecidirConflitoDoRetornoDoInepRequest): boolean {
  if (typeof retido !== 'object' || retido === null) return false;
  return (
    'numeroDaLinha' in retido &&
    'justificativa' in retido &&
    retido.numeroDaLinha === novo.numeroDaLinha &&
    retido.justificativa === novo.justificativa
  );
}

function identificadorDoPedido({ escopo, alvo }: PedidoDeDecisao): string {
  return [
    escopo.processoId,
    escopo.etapaId,
    escopo.edicao,
    alvo.ocorrenciaId,
    alvo.ofertaCursoId,
  ].join('|');
}
