import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  deClausulasDoWire,
  dadosParaLeitura,
  resumoDaRegra,
} from '@uniplus/shared-inscricao/formulario';
import { codigoComNome } from '@uniplus/shared-utils';

import { CatalogoDeDados } from '../passos/cronograma/catalogos/catalogo-de-dados.service';
import type { RegraDaModalidadeOfertada } from './regras-das-modalidades';

let proximoId = 0;

/**
 * Quem concorre em cada modalidade ofertada, pela regra que o processo congelou, só para leitura:
 * a regra se escreve no cadastro de modalidades, e o processo a copia ao gravar o quadro de vagas.
 */
@Component({
  selector: 'sel-regras-das-modalidades',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .regras-das-modalidades__lista {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
      margin: 0;
    }
    .regras-das-modalidades__lista dd {
      margin: 0;
    }
    .regras-das-modalidades__lista dt,
    .regras-das-modalidades__lista dd {
      overflow-wrap: anywhere;
    }
  `,
  template: `
    <section class="regras-das-modalidades" [attr.aria-labelledby]="tituloId">
      <h3 class="form-section__title" [id]="tituloId">Quem concorre em cada modalidade</h3>
      <p class="field__hint">
        A regra vem do cadastro de modalidades e fica congelada no processo quando o quadro de vagas
        é gravado.
      </p>
      <dl class="regras-das-modalidades__lista">
        @for (linha of linhas(); track linha.codigo) {
          <div>
            <dt>
              <strong>{{ linha.rotulo }}</strong>
              @if (linha.descricao) {
                — {{ linha.descricao }}
              }
            </dt>
            <dd>{{ linha.quemConcorre }}</dd>
          </div>
        }
      </dl>
    </section>
  `,
})
export class RegrasDasModalidadesComponent {
  readonly modalidades = input.required<readonly RegraDaModalidadeOfertada[]>();

  private readonly catalogoDeDados = inject(CatalogoDeDados);

  protected readonly tituloId = `regras-das-modalidades-${proximoId++}`;

  constructor() {
    this.catalogoDeDados.carregar();
  }

  protected readonly linhas = computed(() => {
    // Sem o catálogo, as condições não se leem pelos nomes dos dados.
    const semCatalogo = this.catalogoDeDados.carregando() || this.catalogoDeDados.erro() !== null;
    const dados = semCatalogo ? null : dadosParaLeitura(this.catalogoDeDados.dados());
    return this.modalidades().map((modalidade) => ({
      codigo: modalidade.codigo,
      rotulo: codigoComNome(modalidade.codigo, modalidade.nome),
      descricao: modalidade.descricao,
      quemConcorre: resumoDaRegra(deClausulasDoWire(modalidade.regra), dados),
    }));
  });
}
