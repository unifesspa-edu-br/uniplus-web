import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import type { LocalDaBanca } from '@uniplus/shared-data/selecao';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { PedidosDaBanca } from './pedidos-incertos-da-composicao';

@Injectable()
export class EnviosDasBancas {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private pedidos = new Map<string, PedidosDaBanca>();
  private readonly versao = signal(0);
  private processo: string | null = null;
  private pessoa: string | null | undefined;

  constructor() {
    effect(() => {
      const pessoa = this.capacidades.pessoaDaSessao();
      untracked(() => this.descartarSePessoaMudou(pessoa));
    });
  }

  daBanca(local: LocalDaBanca): PedidosDaBanca {
    this.versao();
    if (this.processo !== local.processoId) this.pedidos = new Map();
    this.processo = local.processoId;
    const chave = `${local.processoId}|${local.faseId}|${local.etapaId ?? 'sem-etapa'}|${local.bancaId}`;
    const pedido = this.pedidos.get(chave) ?? new PedidosDaBanca();
    this.pedidos.set(chave, pedido);
    return pedido;
  }

  contem(pedido: PedidosDaBanca): boolean {
    return [...this.pedidos.values()].includes(pedido);
  }

  private descartarSePessoaMudou(pessoa: string | null): void {
    if (this.pessoa !== undefined && pessoa !== this.pessoa) this.descartar();
    this.pessoa = pessoa;
  }

  descartar(): void {
    this.pedidos.forEach((pedido) => pedido.descartar());
    this.pedidos.clear();
    this.versao.update((versao) => versao + 1);
  }
}
