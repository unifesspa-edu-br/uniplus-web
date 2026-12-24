import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ListaDeConferenciaView } from '@uniplus/shared-data/configuracao';
import type { DadoEscolhivel } from '@uniplus/shared-inscricao/formulario';
import { ItensDeConferenciaComponent } from '@uniplus/shared-inscricao/itens-de-conferencia';

/** A lista para quem só consulta: nada se edita. */
@Component({
  selector: 'cfg-consulta-da-lista',
  imports: [ItensDeConferenciaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lista().descricao; as descricao) {
      <p>{{ descricao }}</p>
    }
    <section class="panel" aria-labelledby="cfg-lista-itens-titulo">
      <div class="panel-head">
        <div class="panel-head__title">
          <h2 id="cfg-lista-itens-titulo">Itens</h2>
        </div>
      </div>
      @if (lista().itens.length === 0) {
        <p>Esta lista não tem itens.</p>
      }
      <insc-itens-de-conferencia [itens]="lista().itens" [dados]="dados()" />
    </section>
  `,
})
export class ConsultaDaListaComponent {
  readonly lista = input.required<ListaDeConferenciaView>();
  readonly dados = input.required<ReadonlyMap<string, DadoEscolhivel> | null>();
}
