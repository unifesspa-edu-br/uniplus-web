import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ModeloDocumentalCertameDto } from '@uniplus/shared-data/selecao';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

@Component({
  selector: 'insc-arquivos-do-modelo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: contents;
    }
    a {
      display: block;
      width: fit-content;
      min-height: var(--touch-min);
      overflow-wrap: anywhere;
    }
    a:focus-visible {
      outline: none;
      box-shadow: var(--focus-ring);
    }
    a.com-icone {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      color: var(--text-link);
      font-weight: var(--weight-semibold);
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    a.com-icone:focus-visible {
      border-radius: var(--radius-sm);
    }
  `,
  template: `
    @for (arquivo of modelo().arquivos; track $index) {
      <a [class.com-icone]="icone()" [href]="arquivo.urlDownload">
        @if (icone()) {
          <i class="pi pi-download" aria-hidden="true"></i>
        }
        Baixar o modelo ({{ arquivo.formato.rotulo }}, {{ tamanho(arquivo.tamanhoBytes) }})
        <span class="sr-only"> de {{ documento() }}: {{ modelo().nome }}</span>
      </a>
    }
  `,
})
export class ArquivosDoModeloComponent {
  readonly modelo = input.required<ModeloDocumentalCertameDto>();
  readonly documento = input.required<string | null>();
  readonly icone = input(false);
  protected readonly tamanho = formatarTamanhoDeArquivo;
}
