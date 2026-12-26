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
  untracked,
  viewChild,
} from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';

import type { SituacaoDoEnvio } from './envio-conferido';

type SituacaoComMensagem = 'consultando' | 'sem-consulta' | 'nao-registrado' | 'diferente';

/** A mensagem de cada situação, com as palavras do que foi enviado. */
export type MensagensDoEnvio = Readonly<Record<SituacaoComMensagem, string>>;

/**
 * O que se sabe do envio, anunciado ao leitor de tela. Recebe o foco quando a situação muda,
 * porque o botão que enviou deixa de ser o próximo passo.
 */
@Component({
  selector: 'sel-situacao-do-envio',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sem mensagem a região continua na página, para ser anunciada depois, mas não ocupa espaço.
  host: { '[class.sr-only]': '!mensagem()' },
  template: `
    <div #aviso role="status" tabindex="-1">
      @if (mensagem(); as texto) {
        <ui-alert variant="warning" [dynamic]="false">{{ texto }}</ui-alert>
      }
    </div>
    @if (podeConsultar()) {
      <button type="button" class="btn btn--secondary" (click)="consultar.emit()">
        Consultar de novo
      </button>
    }
  `,
})
export class SituacaoDoEnvioComponent {
  readonly situacao = input.required<SituacaoDoEnvio>();
  readonly mensagens = input.required<MensagensDoEnvio>();
  readonly consultar = output<void>();

  private readonly injector = inject(Injector);
  private readonly aviso = viewChild.required<ElementRef<HTMLElement>>('aviso');
  protected readonly mensagem = computed(() => {
    const porSituacao: Partial<Record<SituacaoDoEnvio, string>> = this.mensagens();
    return porSituacao[this.situacao()] ?? '';
  });

  /** Sem resposta da consulta, ou antes de a API terminar de gravar, vale perguntar outra vez. */
  protected readonly podeConsultar = computed(() =>
    ['sem-consulta', 'nao-registrado'].includes(this.situacao()),
  );

  constructor() {
    effect(() => {
      if (this.mensagem()) untracked(() => this.focar());
    });
  }

  private focar(): void {
    afterNextRender(() => this.aviso().nativeElement.focus(), { injector: this.injector });
  }
}
