import { Injectable, computed, signal } from '@angular/core';
import type { MotivoDaPreAnaliseDto, PedidoNoRascunhoDto } from '@uniplus/shared-data/selecao';

import type { PontoEnviado } from '../cadastro/ponto-enviado';
import { chaveDoItem, itemDoPonto } from '../cadastro/pontos-do-cadastro';
import { PreenchimentoComMotivo, type MotivoETexto } from './preenchimento-com-motivo';
import { MOTIVO_DO_REENVIO_OBRIGATORIO } from './regras-do-pedido-de-reenvio';

export const LIMITE_DA_EXPLICACAO = 500;

export function motivoEExplicacao({ motivoId, explicacao }: PedidoNoRascunhoDto): MotivoETexto {
  return { motivoId: motivoId ?? '', texto: explicacao };
}

/**
 * O pedido de reenvio que a pessoa está escrevendo. O texto fica aqui, e só na memória, para não
 * se perder sem aviso se o cadastro sair da tela.
 */
@Injectable()
export class PedidoDeReenvioEmPreparo {
  private readonly escolhido = signal<PontoEnviado | null>(null);
  readonly preenchimento = new PreenchimentoComMotivo(
    LIMITE_DA_EXPLICACAO,
    MOTIVO_DO_REENVIO_OBRIGATORIO,
  );
  /** `id` do texto que explica por que não se pede reenvio neste cadastro. */
  readonly idDoMotivoGeral = 'motivo-para-nao-pedir-reenvio';
  readonly ponto = this.escolhido.asReadonly();
  private readonly item = computed(() => {
    const ponto = this.escolhido();
    return ponto && itemDoPonto(ponto);
  });
  readonly chave = computed(() => {
    const item = this.item();
    return item ? chaveDoItem(item) : '';
  });

  abrir(
    ponto: PontoEnviado,
    motivos: readonly MotivoDaPreAnaliseDto[],
    atual?: PedidoNoRascunhoDto,
    gravado?: PedidoNoRascunhoDto,
  ): void {
    this.escolhido.set(ponto);
    this.preenchimento.abrir(
      motivos,
      atual && motivoEExplicacao(atual),
      gravado && motivoEExplicacao(gravado),
    );
  }

  confirmar(): PedidoNoRascunhoDto | null {
    const item = this.item();
    const preenchido = item && this.preenchimento.confirmar();
    if (!preenchido) return null;
    const { motivoId, texto } = preenchido;
    return { ...item, motivoId, ...(texto ? { explicacao: texto } : {}) };
  }

  fechar(): void {
    this.escolhido.set(null);
    this.preenchimento.fechar();
  }
}
