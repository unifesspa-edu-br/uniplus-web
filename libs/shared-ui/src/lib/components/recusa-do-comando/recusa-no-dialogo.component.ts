import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TITULO_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { AlertComponent } from '../alert/alert';
import { RecusaDoCampoComponent } from '../recusa-do-campo/recusa-do-campo';

import {
  TEXTO_PADRAO_DA_RESPOSTA_INCERTA,
  soFaltouAResposta,
  type RecusaVista,
} from './causas-da-recusa';

/** O aviso do topo de um diálogo ou de uma seção: as recusas gerais e a de resultado incerto. */
@Component({
  selector: 'ui-recusa-no-dialogo',
  standalone: true,
  imports: [AlertComponent, RecusaDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (recusa().gerais.length > 0 || recusa().incerta) {
      <div data-recusa-geral tabindex="-1">
        <ui-alert variant="danger" [heading]="tituloDoAviso()">
          <ui-recusa-do-campo [recusas]="recusa().gerais" />
          @if (complemento()) {
            <p>{{ complemento() }}</p>
          }
          @if (recusa().incerta) {
            <p>{{ textoIncerto() }}</p>
          }
        </ui-alert>
      </div>
    }
  `,
})
export class RecusaNoDialogoComponent {
  readonly recusa = input.required<RecusaVista>();
  /** O título próprio de quem usa; vale também quando só faltou a resposta. */
  readonly titulo = input<string>();
  /** Uma orientação a mais depois das causas, como quanto esperar para tentar de novo. */
  readonly complemento = input('');
  readonly textoIncerto = input<string>(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);

  protected readonly tituloDoAviso = computed(() => this.titulo() ?? this.tituloPadrao());
  private readonly tituloPadrao = computed(() =>
    soFaltouAResposta(this.recusa()) ? TITULO_SEM_RESPOSTA : 'Não foi possível concluir',
  );
}
