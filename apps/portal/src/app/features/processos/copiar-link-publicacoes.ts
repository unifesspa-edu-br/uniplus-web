import { DOCUMENT, Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'ptl-copiar-link-publicacoes',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn--tertiary btn--sm" (click)="copiar()">
      Copiar link das publicações<span class="sr-only"> — {{ nome() }}</span>
    </button>
    <span role="status">{{ mensagem() }}</span>
    @if (alternativa()) {
      <label
        >Copie o endereço
        <input
          #endereco
          readonly
          style="max-width: 100%; min-width: 0"
          [value]="url()"
          (focus)="endereco.select()"
      /></label>
    }
  `,
})
export class CopiarLinkPublicacoesComponent {
  readonly identificador = input.required<string>();
  readonly nome = input.required<string>();
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  protected readonly mensagem = signal('');
  protected readonly alternativa = signal(false);
  protected url(): string {
    const rota = this.router.createUrlTree(['/processos'], {
      queryParams: { publicacoes: this.identificador() },
    });
    return new URL(
      this.location.prepareExternalUrl(this.router.serializeUrl(rota)),
      this.document.location.origin,
    ).href;
  }

  protected async copiar(): Promise<void> {
    try {
      const clipboard = this.document.defaultView?.navigator.clipboard;
      if (!clipboard) throw new Error('Área de transferência indisponível');
      await clipboard.writeText(this.url());
      this.alternativa.set(false);
      this.mensagem.set('Link copiado.');
    } catch {
      this.alternativa.set(true);
      this.mensagem.set('Selecione e copie o endereço.');
    }
  }
}
