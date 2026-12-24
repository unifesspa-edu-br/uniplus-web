import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ListaDeConferenciaView } from '@uniplus/shared-data/configuracao';
import type { DadoEscolhivel } from '@uniplus/shared-inscricao/formulario';
import { CondicoesDoItemComponent } from './condicoes-do-item.component';

/** A lista para quem só consulta: nada se edita. */
@Component({
  selector: 'cfg-consulta-da-lista',
  imports: [CondicoesDoItemComponent],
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
      <ol>
        @for (item of lista().itens; track item.chave) {
          <li>
            <p>{{ item.texto }}</p>
            <p class="field__hint">
              Chave: <code>{{ item.chave }}</code>
            </p>
            <cfg-condicoes-do-item [condicoes]="item.condicoes" [dados]="dados()" />
          </li>
        }
      </ol>
    </section>
  `,
})
export class ConsultaDaListaComponent {
  readonly lista = input.required<ListaDeConferenciaView>();
  readonly dados = input.required<ReadonlyMap<string, DadoEscolhivel> | null>();
}
