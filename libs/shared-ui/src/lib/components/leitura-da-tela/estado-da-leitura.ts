import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AlertComponent } from '../alert/alert';
import { FalhaDeLeituraComponent } from '../alerta-nova-tentativa';
import { EmptyStateComponent } from '../empty-state/empty-state';
import type { LeituraDaTela } from './leitura-da-tela';

/** O que a tela mostra enquanto a leitura não entrega os dados. */
@Component({
  selector: 'ui-estado-da-leitura',
  standalone: true,
  imports: [AlertComponent, EmptyStateComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (leitura().situacao()) {
      @case ('lendo') {
        <p class="u-body-sm" role="status">Carregando…</p>
      }
      @case ('nao-encontrada') {
        <ui-empty-state [heading]="naoEncontrada()" [description]="detalheNaoEncontrada()" />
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
  readonly detalheNaoEncontrada = input('');
}
