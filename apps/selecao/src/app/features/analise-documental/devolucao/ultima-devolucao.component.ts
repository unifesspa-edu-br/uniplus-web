import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';

/** Quando o cadastro em tela já voltou para nova análise, e por quê. */
@Component({
  selector: 'sel-ultima-devolucao',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (leitura.cadastro()?.ultimaDevolucao; as devolucao) {
      <ui-alert variant="warning" heading="Cadastro devolvido para nova análise">
        <p>
          Devolvido em {{ data(devolucao.devolvidaEm) }}
          @if (devolucao.devolvidaPor?.nome; as nome) {
            por {{ nome }}
          }
        </p>
        <p>Justificativa: {{ devolucao.justificativa }}</p>
      </ui-alert>
    }
  `,
})
export class UltimaDevolucaoComponent {
  protected readonly leitura = inject(LeituraDoCadastro);

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }
}
