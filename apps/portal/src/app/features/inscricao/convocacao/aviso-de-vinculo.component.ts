import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { AlertComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import type { AvisoDeVinculo } from './aviso-de-vinculo';
import { TEXTOS_DO_AVISO_DE_VINCULO } from './textos-do-aviso-de-vinculo';

/** O aviso do vínculo de graduação, com o botão que pede a verificação de novo. */
@Component({
  selector: 'ptl-aviso-de-vinculo',
  standalone: true,
  imports: [AlertComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': 'aviso() === null' },
  templateUrl: './aviso-de-vinculo.component.html',
  styleUrl: './aviso-de-vinculo.component.css',
})
export class AvisoDeVinculoComponent {
  private readonly injector = inject(Injector);
  private readonly quadro = viewChild<ElementRef<HTMLElement>>('quadro');
  private readonly botao = viewChild<ElementRef<HTMLButtonElement>>('botao');

  readonly aviso = input.required<AvisoDeVinculo | null>();
  readonly verificar = output<void>();
  /** O botão saiu da tela com o foco nele, e não ficou aviso para recebê-lo. */
  readonly focoSemLugar = output<void>();

  protected readonly TEXTOS = TEXTOS_DO_AVISO_DE_VINCULO;

  constructor() {
    this.guardarOFocoDoBotao();
  }

  focar(): void {
    this.quadro()?.nativeElement.focus();
  }

  protected pedirVerificacao(): void {
    if (this.aviso()?.verificacao === 'oferecida') this.verificar.emit();
  }

  /** O efeito roda antes de o modelo mudar: o botão que vai sair ainda está na tela, com o foco. */
  private guardarOFocoDoBotao(): void {
    effect(() => {
      const verificacao = this.aviso()?.verificacao ?? 'sem-oferta';
      if (verificacao !== 'sem-oferta' || !untracked(() => this.botaoTemOFoco())) return;
      afterNextRender(() => this.levarOFocoAoAviso(), { injector: this.injector });
    });
  }

  private botaoTemOFoco(): boolean {
    const botao = this.botao()?.nativeElement;
    return botao !== undefined && botao === botao.ownerDocument.activeElement;
  }

  private levarOFocoAoAviso(): void {
    const quadro = this.quadro()?.nativeElement;
    if (quadro) quadro.focus();
    else this.focoSemLugar.emit();
  }
}
