import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { IndisponivelPeloMotivoDirective, type RecusaDoCampo } from '@uniplus/shared-ui/components';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import {
  type FormularioDoReenvio,
  type ItemReenviavel,
  itensReenviaveis,
} from './formulario-do-reenvio';
import type { ResultadoDoReenvio } from './gravacao-do-reenvio';
import { ItemPedidoComponent } from './item-pedido.component';
import type { ItemNaTela, PedidoNaTela } from './pedidos-por-formulario';
import { ResultadoDoReenvioComponent } from './resultado-do-reenvio.component';
import { fraseDosQueFicamAbertos, oQueFaltaParaReenviar } from './textos-do-reenvio';

/** Um pedido da análise: quando foi feito, até quando vale, os itens dele e o reenvio dos que estão prontos. */
@Component({
  selector: 'ptl-pedido-de-reenvio',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, ItemPedidoComponent, ResultadoDoReenvioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedido-de-reenvio.component.html',
  styleUrl: './pedido-de-reenvio.component.css',
})
export class PedidoDeReenvioComponent {
  private readonly documento = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly itens = viewChildren(ItemPedidoComponent);
  private readonly mensagem = viewChild(ResultadoDoReenvioComponent);

  readonly pedido = input.required<PedidoNaTela>();
  /** Com a data do pedido, distingue o botão deste do botão dos outros para o leitor de tela. */
  readonly tituloDoFormulario = input.required<string>();
  /** Nulo enquanto o formulário não foi lido: o pedido só se lê. */
  readonly formulario = input<FormularioDoReenvio | null>(null);
  /** Como terminou o último reenvio deste pedido. */
  readonly resultado = input<ResultadoDoReenvio | null>(null);
  readonly reenviando = input(false);
  /** Por que o reenvio espera, quando algo no formulário o impede. */
  readonly espera = input<string | null>(null);
  readonly reenviar = output<readonly ItemReenviavel[]>();

  /** A pessoa já tentou reenviar: o que falta em cada resposta passa a aparecer junto dela. */
  protected readonly mostrarPendencias = signal(false);
  private readonly reenviaveis = computed(() => {
    const formulario = this.formulario();
    return formulario ? itensReenviaveis(this.pedido().itens, formulario) : [];
  });
  private readonly prontos = computed(() => this.reenviaveis().filter(({ pronto }) => pronto));
  protected readonly semConfirmacao = computed(() => this.resultado()?.tipo === 'semConfirmacao');
  protected readonly mostraReenvio = computed(() => this.reenviaveis().length > 0);
  protected readonly motivo = computed(() => {
    const espera = this.espera();
    if (espera !== null || this.semConfirmacao()) return espera;
    if (this.prontos().length > 0) return null;
    return oQueFaltaParaReenviar(this.reenviaveis().map(({ item }) => item));
  });
  /** Nulo quando não há o que reenviar ou quando nada fica de fora. */
  protected readonly ficamAbertos = computed(() => {
    const deFora = this.reenviaveis().filter(({ pronto }) => !pronto);
    if (this.prontos().length === 0 || deFora.length === 0) return null;
    return fraseDosQueFicamAbertos(deFora.map(({ item }) => item));
  });
  protected readonly idDoMotivo = computed(() => `pedido-${this.pedido().pedidoId}-motivo`);

  constructor() {
    this.levarOFocoAoResultado();
  }

  /** A recusa de uma resposta sai quando a pessoa a muda; as dos outros itens ficam. */
  protected recusasDe({ itemDoPedidoId }: ItemNaTela): readonly RecusaDoCampo[] {
    const resultado = this.resultado();
    if (resultado?.tipo !== 'recusado') return [];
    const dado = this.formulario()?.dados.get(itemDoPedidoId);
    const recusado = resultado.corpo.itens.find((item) => item.itemDoPedidoId === itemDoPedidoId);
    const mudou = dado && !conteudoIgualSemOrdemDeChaves(dado.resposta, recusado?.resposta);
    return mudou ? [] : (resultado.recusas.dosItens.get(itemDoPedidoId) ?? []);
  }

  protected pedirReenvio(): void {
    if (this.motivo() !== null) return;
    const pendente = this.reenviaveis().find(({ comPendencia }) => comPendencia);
    const falta = pendente !== undefined && !this.semConfirmacao();
    this.mostrarPendencias.set(falta);
    if (falta) this.itemNaTela(pendente.item.itemDoPedidoId)?.focarOCampoACorrigir();
    else this.reenviar.emit(this.prontos());
  }

  private levarOFocoAoResultado(): void {
    effect(() => {
      const resultado = this.resultado();
      if (resultado === null) return;
      afterNextRender(() => this.focar(resultado), { injector: this.injector });
    });
  }

  private focar(resultado: ResultadoDoReenvio): void {
    const item = this.itemDoResultado(resultado);
    if (resultado.tipo === 'recebido' && this.focoEmOutroLugar()) return;
    if (item) item.focar();
    else this.mensagem()?.focar();
  }

  /** O primeiro item recebido, ou o primeiro recusado quando a recusa é só de itens. */
  private itemDoResultado(resultado: ResultadoDoReenvio): ItemPedidoComponent | undefined {
    if (resultado.tipo === 'recebido') {
      return this.itens().find((i) => resultado.itens.includes(i.item().itemDoPedidoId));
    }
    if (resultado.tipo !== 'recusado' || resultado.recusas.doPedido.length > 0) return undefined;
    return this.itens().find((i) => resultado.recusas.dosItens.has(i.item().itemDoPedidoId));
  }

  private itemNaTela(itemDoPedidoId: string): ItemPedidoComponent | undefined {
    return this.itens().find((i) => i.item().itemDoPedidoId === itemDoPedidoId);
  }

  /** A confirmação pode chegar numa releitura, com a pessoa já ocupada em outra parte da página. */
  private focoEmOutroLugar(): boolean {
    const focado = this.documento.activeElement;
    return focado !== null && focado !== this.documento.body && !this.host.contains(focado);
  }
}
