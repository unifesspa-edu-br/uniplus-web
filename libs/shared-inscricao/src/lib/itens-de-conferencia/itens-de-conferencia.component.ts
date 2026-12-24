import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { DadoEscolhivel } from '@uniplus/shared-inscricao/formulario';
import { CondicoesDoItemComponent } from './condicoes-do-item.component';
import type { ItemDeConferencia } from './item-de-conferencia';

/** Os itens que a banca confere, na ordem gravada, só para leitura. */
@Component({
  selector: 'insc-itens-de-conferencia',
  imports: [CondicoesDoItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol>
      @for (item of itens(); track item.chave) {
        <li>
          <p>{{ item.texto }}</p>
          <p class="field__hint">
            Chave: <code>{{ item.chave }}</code>
          </p>
          <insc-condicoes-do-item [condicoes]="item.condicoes" [dados]="dados()" />
        </li>
      }
    </ol>
  `,
  styles: ':host { display: block; }',
})
export class ItensDeConferenciaComponent {
  readonly itens = input.required<readonly ItemDeConferencia[]>();
  /** Os dados do catálogo, que nomeiam as condições; `null` enquanto ele não é lido. */
  readonly dados = input.required<ReadonlyMap<string, DadoEscolhivel> | null>();
}
