import { CAMPO_CICLOS_NOVOS } from './recusa-de-ciclo-novo';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import {
  CiclosNovosDaRetificacao,
  identificadorDoCiclo,
  identidadeDoCiclo,
  type CicloNovoDisponivel,
} from './ciclos-novos-da-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';

@Component({
  selector: 'sel-ciclos-novos-da-retificacao',
  standalone: true,
  imports: [RecusaDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ciclos.disponiveis().length) {
      <fieldset
        id="retificacao-ciclos-novos"
        tabindex="-1"
        class="form-section min-w-0"
        aria-describedby="retificacao-ciclos-novos-recusas"
      >
        <legend><h2 class="form-section__title">Novos ciclos de recurso</h2></legend>
        <p>Marque os resultados preliminares que abrirão novo ciclo de recurso.</p>
        <ui-recusa-do-campo id="retificacao-ciclos-novos-recusas" [recusas]="recusasDaLista()" />
        @for (item of ciclos.disponiveis(); track identidade(item)) {
          <div class="field">
            <label class="checkbox">
              <input
                #caixa
                type="checkbox"
                [id]="identificador(item)"
                [checked]="ciclos.estaMarcado(item)"
                [attr.data-ordem-da-recusa]="recusasDoItem(item)[0]?.ordem ?? null"
                [attr.aria-invalid]="recusasDoItem(item).length ? 'true' : null"
                [attr.aria-describedby]="
                  recusasDoItem(item).length ? identificador(item) + '-recusas' : null
                "
                (change)="ciclos.marcar(item, caixa.checked)"
              />
              <span class="checkbox__box" aria-hidden="true"></span>
              <span>{{ item.rotulo }}</span>
            </label>
            <ui-recusa-do-campo
              [id]="identificador(item) + '-recusas'"
              [recusas]="recusasDoItem(item)"
            />
          </div>
        }
      </fieldset>
    }
  `,
})
export class CiclosNovosDaRetificacaoComponent {
  protected readonly ciclos = inject(CiclosNovosDaRetificacao);
  private readonly publicacao = inject(PublicacaoDaRetificacao);
  protected readonly identificador = identificadorDoCiclo;
  protected readonly identidade = identidadeDoCiclo;
  protected recusasDaLista() {
    return this.publicacao.recusas().filter((recusa) => recusa.campo === CAMPO_CICLOS_NOVOS);
  }
  protected recusasDoItem(item: CicloNovoDisponivel) {
    return this.publicacao
      .recusas()
      .filter((recusa) => this.publicacao.cicloDaRecusa(recusa.campo) === identidadeDoCiclo(item));
  }
}
