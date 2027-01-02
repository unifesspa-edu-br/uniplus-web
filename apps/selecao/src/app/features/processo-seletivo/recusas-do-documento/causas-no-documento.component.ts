import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { paginaDoErro, type ProblemDetails } from '@uniplus/shared-core/http';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';

interface CausaNoDocumento {
  readonly field?: string | null;
  readonly code: string;
  readonly message: string;
  readonly posicaoNoArquivo?: { readonly linha: number; readonly coluna?: number };
}

@Component({
  selector: 'sel-causas-no-documento',
  standalone: true,
  imports: [RecusaDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (itens().length > 0) {
      <ul>
        @for (item of itens(); track $index) {
          <li>
            @if (item.causa.field === '') {
              <p>Documento inteiro</p>
            } @else if (item.causa.field !== null && item.causa.field !== undefined) {
              <p class="causa-no-documento__ponto">
                Ponto do documento: {{ nomeDoCampo()(item.causa.field) ?? item.causa.field }}
              </p>
            }
            @if (item.causa.posicaoNoArquivo; as posicao) {
              <p>
                {{
                  'Linha: ' +
                    posicao.linha +
                    (posicao.coluna !== undefined ? ', coluna: ' + posicao.coluna : '')
                }}
              </p>
            }
            <ui-recusa-do-campo [recusas]="[item.recusa]" />
          </li>
        }
      </ul>
    }
  `,
})
export class CausasNoDocumentoComponent {
  readonly causas = input.required<readonly CausaNoDocumento[]>();
  readonly problema = input<
    (Pick<ProblemDetails, 'type'> & Partial<Pick<ProblemDetails, 'code' | 'errors'>>) | null
  >(null);
  readonly nomeDoCampo = input<(campo: string) => string | null | undefined>(() => null);
  protected readonly itens = computed(() => {
    const problema = this.problema();
    return this.causas().map((causa) => ({
      causa,
      recusa: {
        mensagem: causa.message,
        codigo: causa.code,
        pagina: problema ? paginaDoErro(problema, causa.code) : null,
      },
    }));
  });
}
