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
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type IdentificacaoDaConvocacao,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  IndisponivelPeloMotivoDirective,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ConfirmacaoDeSaidaComponent } from '../../formulario/confirmacao-de-saida.component';
import { VerificacaoComAAbaVisivel } from '../../formulario/verificacao-com-a-aba-visivel';
import { LeituraDosPedidos } from './leitura-dos-pedidos';
import { ReenvioDoFormularioComponent } from './reenvio-do-formulario.component';
import { avisoAoSair } from './textos-do-reenvio';

/**
 * O que a análise pediu que a pessoa mandasse de novo, numa convocação: os itens, o texto de quem
 * analisa, o prazo e a situação de cada um, e o reenvio deles. O endereço leva só o processo e a convocação.
 */
@Component({
  selector: 'ptl-pedidos-de-reenvio-page',
  standalone: true,
  imports: [
    AlertComponent,
    ConfirmacaoDeSaidaComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    IndisponivelPeloMotivoDirective,
    PageHeaderComponent,
    ReenvioDoFormularioComponent,
    RegiaoDeAvisoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LeituraDosPedidos],
  templateUrl: './pedidos-de-reenvio.page.html',
  styleUrl: './pedidos-de-reenvio.page.css',
})
export class PedidosDeReenvioPage {
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly cabecalho = viewChild.required(PageHeaderComponent);
  private readonly botaoDeAtualizar = viewChild<ElementRef<HTMLElement>>('atualizar');
  private readonly saida = viewChild.required(ConfirmacaoDeSaidaComponent);
  private readonly reenvios = viewChildren(ReenvioDoFormularioComponent);
  protected readonly leitura = inject(LeituraDosPedidos);
  private readonly verificacao = new VerificacaoComAAbaVisivel(() =>
    this.leitura.relerEmSegundoPlano(),
  );

  readonly processoId = input.required<string>();
  readonly convocacaoId = input.required<string>();

  private readonly convocacao = computed<IdentificacaoDaConvocacao>(() => ({
    processoSeletivoId: this.processoId(),
    convocacaoId: this.convocacaoId(),
  }));

  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const estado = this.leitura.estado();
      return estado.tipo === 'falha' ? estado.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recusada: computed(() => this.leitura.estado().tipo === 'inexistente'),
    recarregar: () => this.leitura.abrir(this.convocacao()),
    destino: () => this.host.querySelector('h1'),
  });

  protected readonly atualizacao = acompanharLeitura({
    falha: this.leitura.falhaDaReleitura,
    pendente: this.leitura.relendo,
    recarregar: () => this.leitura.reler(),
    destino: () => this.botaoDeAtualizar()?.nativeElement,
  });

  private readonly naoReenviado = computed(() => ({
    arquivo: this.reenvios().some((reenvio) => reenvio.haArquivoNaoReenviado()),
    resposta: this.reenvios().some((reenvio) => reenvio.haRespostaNaoReenviada()),
  }));
  protected readonly haItemNaoReenviado = computed(
    () => this.naoReenviado().arquivo || this.naoReenviado().resposta,
  );
  protected readonly avisoAoSair = computed(() => avisoAoSair(this.naoReenviado()));

  private readonly haItemEmVerificacao = computed(() => {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'pronto') return false;
    const itens = estado.formularios.flatMap((f) => f.pedidos.flatMap((p) => p.itens));
    return itens.some((item) => item.codigoDaSituacao === Codigo.EM_VERIFICACAO);
  });

  constructor() {
    this.abrirAConvocacaoDoEndereco();
    this.devolverOFocoPerdido();
    this.verificacao.acompanhar(() => {
      this.leitura.respondidas();
      return this.haItemEmVerificacao();
    });
  }

  confirmarSaida(): boolean | Promise<boolean> {
    return this.saida().confirmar();
  }

  /** O roteador reaproveita a página ao ir de uma convocação para outra: cada endereço abre de novo. */
  private abrirAConvocacaoDoEndereco(): void {
    effect(() => {
      const convocacao = this.convocacao();
      untracked(() => this.leitura.abrir(convocacao));
      afterNextRender(() => this.cabecalho().focar(), { injector: this.injector });
    });
  }

  /** A releitura pode tirar da tela o que tinha o foco, como o envio de um item cujo prazo terminou. */
  private devolverOFocoPerdido(): void {
    const focado = (): Element | null => this.host.querySelector(':focus');
    effect(() => {
      this.leitura.estado();
      const antes = focado();
      if (antes === null) return;
      const item = antes.closest('ptl-item-pedido');
      const devolver = (): void => {
        if (focado() === null) this.focarOTituloDoItem(item);
      };
      afterNextRender(devolver, { injector: this.injector });
    });
  }

  /** O item que saiu da tela, ou o que nunca foi de um item, deixa o foco no título da página. */
  private focarOTituloDoItem(item: Element | null): void {
    const titulo = item?.isConnected ? item.querySelector<HTMLElement>('h4') : null;
    if (titulo) titulo.focus();
    else this.cabecalho().focar();
  }
}
