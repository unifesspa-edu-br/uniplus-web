import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import {
  ArquivosDoDocumentoComponent,
  type CadastroDosArquivos,
} from './arquivos-do-documento.component';
import { DadosParaConferirComponent } from './dados-para-conferir.component';
import { porPessoa, type DocumentoDoCadastro } from './documento-do-cadastro';

/** Os documentos sem decisão a tomar: em consulta, ou os que a exigência não obriga. */
@Component({
  selector: 'sel-documentos-do-cadastro',
  standalone: true,
  imports: [ArquivosDoDocumentoComponent, DadosParaConferirComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-grid form-grid--1col">
      <h2>{{ titulo() }}</h2>
      @for (pessoa of pessoas(); track pessoa.id) {
        <h3>{{ pessoa.rotulo }}</h3>
        @for (documento of pessoa.documentos; track documento.chave) {
          <article class="field-group">
            <h4>{{ documento.exigencia }}</h4>
            <p>Situação da entrega: {{ documento.entrega }}</p>
            <sel-dados-para-conferir [documento]="documento" />
            <sel-arquivos-do-documento
              [cadastro]="cadastro()"
              [documento]="documento.titulo"
              [arquivos]="documento.arquivos"
            />
          </article>
        }
      }
    </section>
  `,
})
export class DocumentosDoCadastroComponent {
  readonly titulo = input('Documentos');
  readonly documentos = input.required<readonly DocumentoDoCadastro[]>();
  readonly cadastro = input.required<CadastroDosArquivos>();
  protected readonly pessoas = computed(() => porPessoa(this.documentos()));
}
