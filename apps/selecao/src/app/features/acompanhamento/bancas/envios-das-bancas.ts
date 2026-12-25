import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import type { LocalDaBanca, LocalDaPortaria } from '@uniplus/shared-data/selecao';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { PedidosDaBanca } from './pedidos-incertos-da-composicao';
import { PedidosDaPortaria, PedidosDasPortarias } from './portaria/pedidos-da-portaria';

@Injectable()
export class EnviosDasBancas {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private pedidos = new Map<string, PedidosDaBanca>();
  private portarias = new Map<string, PedidosDaPortaria>();
  private cadastros = new PedidosDasPortarias();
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
    this.abrirProcesso(local.processoId);
    const chave = `${local.processoId}|${local.faseId}|${local.etapaId ?? 'sem-etapa'}|${local.bancaId}`;
    const pedido = this.pedidos.get(chave) ?? new PedidosDaBanca();
    this.pedidos.set(chave, pedido);
    return pedido;
  }

  /** Os envios do processo que ainda não são de uma portaria: o cadastro dela. */
  doProcesso(processoId: string): PedidosDasPortarias {
    this.abrirProcesso(processoId);
    return this.cadastros;
  }

  daPortaria({ processoId, portariaId }: LocalDaPortaria): PedidosDaPortaria {
    this.abrirProcesso(processoId);
    const pedido = this.portarias.get(portariaId) ?? new PedidosDaPortaria();
    this.portarias.set(portariaId, pedido);
    return pedido;
  }

  contem(pedido: PedidosDaBanca): boolean {
    return [...this.pedidos.values()].includes(pedido);
  }

  /** Trocar de processo deixa para trás os pedidos do anterior. */
  private abrirProcesso(processoId: string): void {
    this.versao();
    if (this.processo !== processoId) this.esquecer();
    this.processo = processoId;
  }

  private esquecer(): void {
    this.pedidos = new Map();
    this.portarias = new Map();
    this.cadastros = new PedidosDasPortarias();
  }

  private descartarSePessoaMudou(pessoa: string | null): void {
    if (this.pessoa !== undefined && pessoa !== this.pessoa) this.descartar();
    this.pessoa = pessoa;
  }

  descartar(): void {
    this.pedidos.forEach((pedido) => pedido.descartar());
    this.portarias.forEach((pedido) => pedido.descartar());
    this.cadastros.descartar();
    this.esquecer();
    this.versao.update((versao) => versao + 1);
  }
}
