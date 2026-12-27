import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { PedidoNoRascunhoDto } from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';

import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { momentoEmBelem } from '../cadastro/momento';
import { podeDescartarAlteracao } from '../cadastro/mudancas-por-gravar';
import type { PontoEnviado } from '../cadastro/ponto-enviado';
import { chaveDoItem, itemDoPonto } from '../cadastro/pontos-do-cadastro';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { acompanharEdicao, acompanharMotivoParaNaoPedir } from './edicao-da-pre-analise';
import {
  EscritoNoRascunhoComponent,
  motivoPorExtenso,
  type EscritoNoRascunho,
} from './escrito-no-rascunho.component';
import { aceitaPedido, prazoDoFormulario } from './impedimentos-da-pre-analise';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';
import { motivosDoReenvio } from './regras-do-pedido-de-reenvio';

/** O pedido de reenvio em preparo para um documento ou dado, e o que se pode fazer com ele. */
@Component({
  selector: 'sel-pedidos-do-ponto',
  standalone: true,
  imports: [ConfirmDialogComponent, EscritoNoRascunhoComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedidos-do-ponto.component.html',
  styles: `
    .pedido__acoes {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class PedidosDoPontoComponent {
  readonly ponto = input.required<PontoEnviado>();
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly atos = inject(AtosDaPreAnalise);
  private readonly injector = inject(Injector);
  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');
  protected readonly preparo = inject(PedidoDeReenvioEmPreparo);
  protected readonly editavel = acompanharEdicao();
  protected readonly confirmando = signal(false);
  protected readonly naoSeraEntregue =
    'Este pedido não será entregue: o prazo terminou. Use o parecer preliminar, se precisar avisar a pessoa.';
  private readonly preAnalise = computed(() => this.leitura.cadastro()?.preAnalise);
  private readonly chave = computed(() => {
    const item = itemDoPonto(this.ponto());
    return item ? chaveDoItem(item) : '';
  });
  protected readonly prazo = computed(() => {
    const pre = this.preAnalise();
    const prazo = pre && prazoDoFormulario(pre, this.ponto().formularioCodigo);
    if (!prazo?.fimDoPrazo) return null;
    const momento = momentoEmBelem(prazo.fimDoPrazo);
    return prazo.prazoEncerrado
      ? `O prazo para reenviar terminou em ${momento}.`
      : `Pode ser reenviado até ${momento}.`;
  });
  private readonly pedido = computed(() => this.gravacao.pedidos.emTela()[this.chave()]);
  private readonly situacao = computed(() => this.gravacao.pedidos.situacoes()[this.chave()]);
  protected readonly rascunho = computed(() => {
    const pedido = this.pedido();
    const situacao = this.situacao();
    if (!pedido && !situacao) return null;
    const gravado = this.gravacao.pedidos.gravado()[this.chave()];
    return { escrito: this.porExtenso(pedido), gravado: this.porExtenso(gravado), situacao };
  });
  protected readonly erroNaConclusao = computed(() => this.atos.erroDoPedido(this.pedido()));
  protected readonly aceita = computed(() => {
    const pre = this.preAnalise();
    return pre ? aceitaPedido(pre, this.ponto()) : false;
  });
  protected readonly motivoGeral = acompanharMotivoParaNaoPedir();
  protected readonly podePedir = computed(() => this.aceita() && this.rascunho() === null);
  protected readonly podeAlterar = computed(
    () => this.aceita() && !!this.pedido() && motivosDoReenvio(this.preAnalise()).length > 0,
  );
  protected readonly podeDescartar = computed(() => podeDescartarAlteracao(this.situacao()));
  /** Durante a gravação também se retira: a retirada segue no envio seguinte. */
  protected readonly podeRetirar = computed(() => !!this.pedido() && !this.podeDescartar());

  protected pedir(): void {
    if (this.motivoGeral() === null) this.abrir();
  }

  protected abrir(): void {
    const gravado = this.gravacao.pedidos.gravado()[this.chave()];
    this.preparo.abrir(this.ponto(), motivosDoReenvio(this.preAnalise()), this.pedido(), gravado);
  }

  protected retirar(): void {
    this.gravacao.retirarPedido(this.chave());
    this.manterOFoco();
  }

  protected descartar(): void {
    this.gravacao.descartarAlteracaoDoPedido(this.chave());
    this.manterOFoco();
  }

  /** O botão usado sai da tela: o foco fica na área do pedido. */
  private manterOFoco(): void {
    afterNextRender(() => this.area().nativeElement.focus(), { injector: this.injector });
  }

  private porExtenso(pedido: PedidoNoRascunhoDto | undefined): EscritoNoRascunho | null {
    if (!pedido) return null;
    const motivo = motivoPorExtenso(this.gravacao.rotulos().motivos, pedido.motivoId ?? '');
    return { motivo, texto: pedido.explicacao ?? undefined };
  }
}
