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
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { IdentificacaoDaConvocacao } from '@uniplus/shared-data/selecao';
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

import { LeituraDosPedidos } from './leitura-dos-pedidos';
import { ParecerPreliminarComponent } from './parecer-preliminar.component';
import { PedidoDeReenvioComponent } from './pedido-de-reenvio.component';

/**
 * O que a pré-análise entregou numa convocação: os itens a corrigir, com o motivo, o prazo e a situação
 * de cada um, e o parecer preliminar. O endereço leva só o processo e a convocação.
 */
@Component({
  selector: 'ptl-pedidos-de-reenvio-page',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    IndisponivelPeloMotivoDirective,
    PageHeaderComponent,
    ParecerPreliminarComponent,
    PedidoDeReenvioComponent,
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
  protected readonly leitura = inject(LeituraDosPedidos);

  readonly processoId = input.required<string>();
  readonly convocacaoId = input.required<string>();

  private readonly convocacao = computed<IdentificacaoDaConvocacao>(() => ({
    processoSeletivoId: this.processoId(),
    convocacaoId: this.convocacaoId(),
  }));
  private readonly registro = computed(() => `${this.processoId()}|${this.convocacaoId()}`);

  /** Só se manda corrigir e enviar quem tem item a corrigir num formulário que aceita envio. */
  protected readonly temOQueEnviar = computed(() => {
    const estado = this.leitura.estado();
    if (estado.tipo !== 'pronto') return false;
    return estado.formularios.some(
      ({ link, impedimento }) => link !== null && impedimento === null,
    );
  });

  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const estado = this.leitura.estado();
      return estado.tipo === 'falha' ? estado.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recusada: computed(() => this.leitura.estado().tipo === 'inexistente'),
    recarregar: () => this.leitura.abrir(this.convocacao()),
    registro: this.registro,
    destino: () => this.host.querySelector('h1'),
  });

  protected readonly atualizacao = acompanharLeitura({
    falha: this.leitura.falhaDaReleitura,
    pendente: this.leitura.relendo,
    recarregar: () => this.leitura.reler(),
    registro: this.registro,
    destino: () => this.botaoDeAtualizar()?.nativeElement,
  });

  constructor() {
    this.abrirAConvocacaoDoEndereco();
    this.devolverOFocoPerdido();
  }

  /** O roteador reaproveita a página ao ir de uma convocação para outra: cada endereço abre de novo. */
  private abrirAConvocacaoDoEndereco(): void {
    effect(() => {
      const convocacao = this.convocacao();
      untracked(() => this.leitura.abrir(convocacao));
      afterNextRender(() => this.cabecalho().focar(), { injector: this.injector });
    });
  }

  /** A releitura pode tirar da tela o que tinha o foco, como o link de um prazo que terminou. */
  private devolverOFocoPerdido(): void {
    const temFoco = (): boolean => this.host.querySelector(':focus') !== null;
    effect(() => {
      this.leitura.estado();
      if (!temFoco()) return;
      const devolver = (): void => {
        if (!temFoco()) this.cabecalho().focar();
      };
      afterNextRender(devolver, { injector: this.injector });
    });
  }
}
