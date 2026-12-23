import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ItemDaClassificacao } from '@uniplus/shared-data/selecao';
import {
  SOMENTE_AS_MENSAGENS_DA_API,
  recusaVista,
} from '../../../envio-de-comando/causas-da-recusa';
import type { RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { AtalhosDasPendenciasComponent } from './atalhos-das-pendencias.component';

/**
 * A recusa do pedido de cálculo: todas as causas, na ordem da API, e um caminho para as
 * inscrições de cada causa que tem lista.
 */
@Component({
  selector: 'sel-recusa-do-calculo',
  standalone: true,
  imports: [AtalhosDasPendenciasComponent, RecusaNoDialogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-recusa-no-dialogo [recusa]="vista()" />
    <sel-atalhos-das-pendencias [codigos]="codigos()" [item]="item()" />
  `,
})
export class RecusaDoCalculoComponent {
  readonly recusa = input.required<RecusaDoComando | null>();
  readonly item = input.required<ItemDaClassificacao>();

  protected readonly vista = computed(() =>
    recusaVista(this.recusa(), {}, SOMENTE_AS_MENSAGENS_DA_API),
  );

  protected readonly codigos = computed(() => this.vista().gerais.map((geral) => geral.codigo));
}
