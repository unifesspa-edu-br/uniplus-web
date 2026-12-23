import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { dadosParaLeitura, type ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogosDoFormulario } from '../servicos/catalogos-do-formulario.service';
import { termosNaConsulta } from '../termos-na-consulta';

/** Os termos de consentimento que o formulário publicado exige, para quem confere o que o candidato aceita. */
@Component({
  selector: 'sel-termos-na-consulta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 class="form-section__title" [id]="idBase() + '-termos-titulo'">
      Termos de consentimento exigidos
    </h3>
    @if (termos().length > 0) {
      <ol class="doc-list" [attr.aria-labelledby]="idBase() + '-termos-titulo'">
        @for (termo of termos(); track termo.codigo) {
          <li class="doc-item">
            <div class="doc-item__head doc-item__head--consulta">
              <span class="doc-item__name">{{ termo.nome }}</span>
              &ngsp;
              <span class="field__hint">{{ termo.versao }}, {{ termo.aceite }}</span>
            </div>
            @if (termo.condicao !== null) {
              <p class="field__hint">Exibido só quando {{ termo.condicao }}.</p>
            }
          </li>
        }
      </ol>
    } @else {
      <p class="field__hint">Nenhum termo exigido.</p>
    }
  `,
})
export class TermosNaConsultaComponent {
  private readonly dados = inject(CatalogosDoFormulario);
  private readonly store = inject(ProcessoSeletivoStore);

  readonly conteudo = input.required<ConteudoDoFormulario>();
  readonly idBase = input.required<string>();

  /** O nome e a versão saem do processo lido: o cadastro de termos pode ter mudado depois. */
  private readonly versoesFixadas = computed(() =>
    (this.store.remoteSnapshot()?.formularios ?? []).flatMap((formulario) =>
      formulario.termos.map((exigido) => exigido.termo),
    ),
  );

  private readonly dadosParaLeitura = computed(() =>
    this.dados.catalogoCarregando() || this.dados.catalogoErro() !== null
      ? null
      : dadosParaLeitura(this.dados.catalogo()),
  );

  protected readonly termos = computed(() =>
    termosNaConsulta(this.conteudo(), this.versoesFixadas(), this.dadosParaLeitura()),
  );
}
