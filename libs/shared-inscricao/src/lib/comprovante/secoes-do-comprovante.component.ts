import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SecaoDoComprovanteDto } from '@uniplus/shared-data/selecao';
import { SecaoDeDocumentoComponent } from '@uniplus/shared-ui/components';

import { ItensDoComprovanteComponent } from './itens-do-comprovante.component';

/**
 * As seções de um formulário respondido, com as perguntas e os grupos que se repetem. Vai dentro de
 * uma `ui-secao-de-documento` de nível 2, ao corpo da qual contribui seções de nível 3.
 */
@Component({
  selector: 'insc-secoes-do-comprovante',
  standalone: true,
  imports: [ItensDoComprovanteComponent, SecaoDeDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  template: `
    @for (secao of secoes(); track $index) {
      <ui-secao-de-documento
        [titulo]="secao.titulo ?? 'Outras informações'"
        [nivel]="3"
        quebraDePagina="permitida"
      >
        @if (secao.itens.length > 0) {
          <insc-itens-do-comprovante [itens]="secao.itens" />
        }
        @for (grupo of secao.grupos; track grupo.codigo) {
          <ui-secao-de-documento [titulo]="grupo.rotulo" [nivel]="4" largura="inteira">
            @for (ocorrencia of grupo.ocorrencias; track ocorrencia.id) {
              <ui-secao-de-documento [titulo]="ocorrencia.titulo" [nivel]="5">
                <insc-itens-do-comprovante [itens]="ocorrencia.itens" [colunas]="1" />
              </ui-secao-de-documento>
            }
          </ui-secao-de-documento>
        }
      </ui-secao-de-documento>
    }
  `,
})
export class SecoesDoComprovanteComponent {
  readonly secoes = input.required<readonly SecaoDoComprovanteDto[]>();
}
