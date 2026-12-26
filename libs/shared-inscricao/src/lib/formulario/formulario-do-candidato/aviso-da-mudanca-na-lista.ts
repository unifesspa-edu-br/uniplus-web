import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { AlertComponent } from '@uniplus/shared-ui/components';
import type { MudancaNaLista } from './mudancas-na-lista-de-documentos';
import {
  textoDaMudanca,
  textoDoArquivo,
  TITULO_DAS_MUDANCAS,
} from './textos-das-mudancas-na-lista';

/**
 * O que mudou na lista de documentos, à vista até a pessoa fechar. O leitor de tela ouve as mesmas frases
 * na região de avisos do formulário: aqui não há região viva, para ele não as dizer duas vezes.
 */
@Component({
  selector: 'insc-aviso-da-mudanca-na-lista',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-alert variant="info" [dynamic]="false" [heading]="TITULO_DAS_MUDANCAS">
      <ul class="u-list">
        @for (mudanca of mudancas(); track mudanca.id) {
          <li>
            {{ textoDaMudanca(mudanca) }}. {{ textoDoArquivo(mudanca) }}
            @if (mudanca.campo; as campo) {
              <button
                type="button"
                class="btn btn--secondary btn--sm btn--quebrar-linha"
                (click)="irAoDocumento.emit(campo)"
              >
                Ir ao documento<span class="sr-only">: {{ mudanca.texto }}</span>
              </button>
            }
          </li>
        }
      </ul>
      <button alertaAcoes type="button" class="btn btn--tertiary btn--sm" (click)="fechar.emit()">
        Fechar aviso
      </button>
    </ui-alert>
  `,
})
export class AvisoDaMudancaNaListaComponent {
  readonly mudancas = input.required<readonly MudancaNaLista[]>();
  /** O campo do documento em que é preciso anexar de novo. */
  readonly irAoDocumento = output<string>();
  readonly fechar = output<void>();
  protected readonly TITULO_DAS_MUDANCAS = TITULO_DAS_MUDANCAS;
  protected readonly textoDaMudanca = textoDaMudanca;
  protected readonly textoDoArquivo = textoDoArquivo;
}
