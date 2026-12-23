import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
} from '@uniplus/shared-ui/components';
import type { LeituraDaTela } from './leitura-da-tela';

/** O que a tela mostra enquanto a leitura não entrega os dados. */
@Component({
  selector: 'ing-estado-da-leitura',
  standalone: true,
  imports: [AlertComponent, EmptyStateComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (leitura().situacao()) {
      @case ('lendo') {
        <p class="u-body-sm" role="status">Carregando…</p>
      }
      @case ('nao-encontrada') {
        <ui-empty-state [heading]="naoEncontrada()" />
      }
      @case ('acesso-negado') {
        <ui-alert variant="warning" heading="Você não tem acesso a esta consulta">
          <p>{{ leitura().motivo() }}</p>
        </ui-alert>
      }
    }
    <ui-falha-de-leitura titulo="Não foi possível carregar" [leitura]="leitura().falha" />
  `,
})
export class EstadoDaLeituraComponent {
  readonly leitura = input.required<LeituraDaTela>();
  readonly naoEncontrada = input.required<string>();
}
