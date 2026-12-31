import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { AlertComponent } from '../alert/alert';
import { FocoDaNovaTentativa } from '../alerta-nova-tentativa/foco-da-nova-tentativa';

/** Uma consulta que responde antes disso termina sem aviso, para ele não piscar a cada gravação. */
export const ESPERA_ATE_O_AVISO_MS = 2000;

const MENSAGEM = 'A conferência está demorando. Aguarde ou peça a conferência de novo';

/**
 * O aviso de que a tela consulta o que acabou de ser gravado e, por isso, ainda não se libera. A
 * consulta não tem prazo: o botão deixa a pessoa pedi-la de novo quando a resposta não chega. Quem
 * usa descarta o pedido anterior ao receber `conferirDeNovo`.
 *
 * Só aparece quando a consulta demora (`ESPERA_ATE_O_AVISO_MS`). Até lá a tela segue bloqueada com o
 * texto de andamento dela, e quem aponta a mensagem por `aria-describedby` confere antes `visivel`.
 *
 * Decide a visibilidade por dentro, para sobreviver ao fim da consulta: o botão sai da tela com o
 * aviso e, se o foco estava nele, vai para `destino`.
 */
@Component({
  selector: 'ui-conferencia-da-gravacao',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visivel()) {
      <ui-alert variant="info" heading="Conferindo o que foi gravado">
        <p [attr.id]="idDaMensagem()">
          {{ mensagem() }}
        </p>
        <div alertaAcoes class="list-state__retry">
          <button #botao type="button" class="btn btn--secondary btn--sm" (click)="pedirDeNovo()">
            Conferir de novo
          </button>
          <span class="list-state__status" role="status">{{ situacaoDosPedidos() }}</span>
        </div>
      </ui-alert>
    }
  `,
})
export class ConferenciaDaGravacaoComponent {
  /** A consulta do que foi gravado ainda não terminou. */
  readonly conferindo = input.required<boolean>();
  /** Elemento estável que recebe o foco quando o botão sai da tela com o foco nele. */
  readonly destino = input.required<() => HTMLElement | null | undefined>();
  /** Id da mensagem, para o botão indisponível apontá-la quando o aviso está `visivel`. */
  readonly idDaMensagem = input<string | null>(null);
  /**
   * A resposta que chegar devolve tudo o que a pessoa preencheu, e a mensagem diz isso. Fica desligada
   * onde não há nada preenchido ou onde a resposta pode mudar ou retirar parte do que ela preencheu.
   */
  readonly preenchimentoMantido = input(false);
  readonly conferirDeNovo = output<void>();

  private readonly injector = inject(Injector);
  private readonly botao = viewChild<ElementRef<HTMLButtonElement>>('botao');
  private readonly demorou = signal(false);
  /** O aviso está na tela. Lê `demorou` antes: quem usa pode consultá-lo antes de ligar as entradas. */
  readonly visivel = computed(() => this.demorou() && this.conferindo());
  protected readonly mensagem = computed(() =>
    this.preenchimentoMantido()
      ? `${MENSAGEM}: o que você preencheu não foi perdido.`
      : `${MENSAGEM}.`,
  );
  /** Recomeça a contar a cada consulta. */
  private readonly pedidosDeNovo = linkedSignal({
    source: this.conferindo,
    computation: () => 0,
  });
  /** O texto muda a cada pedido, para quem vê e quem ouve saberem que ele foi feito. */
  protected readonly situacaoDosPedidos = computed(() => {
    const pedidos = this.pedidosDeNovo();
    if (pedidos === 0) return '';
    return pedidos === 1
      ? 'Conferência pedida de novo.'
      : `Conferência pedida de novo ${pedidos} vezes.`;
  });

  constructor() {
    effect((aoTerminar) => {
      if (!this.conferindo()) return;
      const espera = setTimeout(() => this.demorou.set(true), ESPERA_ATE_O_AVISO_MS);
      aoTerminar(() => {
        clearTimeout(espera);
        this.demorou.set(false);
      });
    });
    effect(() => {
      if (!this.conferindo()) untracked(() => this.devolverOFoco());
    });
  }

  protected pedirDeNovo(): void {
    this.pedidosDeNovo.update((pedidos) => pedidos + 1);
    this.conferirDeNovo.emit();
  }

  /** O efeito roda antes de o aviso sair da tela: o botão ainda diz se o foco está nele. */
  private devolverOFoco(): void {
    const botao = this.botao()?.nativeElement;
    if (botao === undefined || document.activeElement !== botao) return;
    const foco = new FocoDaNovaTentativa(this.destino(), () => undefined, this.injector);
    foco.marcar();
    foco.concluir(false);
  }
}
