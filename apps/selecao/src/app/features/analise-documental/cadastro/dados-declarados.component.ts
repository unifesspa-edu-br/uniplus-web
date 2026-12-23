import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SecaoDeDadosDeclaradosDto } from '@uniplus/shared-data/selecao';

import { ItensDeDadosDeclaradosComponent } from './itens-de-dados-declarados.component';

function temConteudo(secao: SecaoDeDadosDeclaradosDto): boolean {
  return secao.itens.length > 0 || secao.grupos.length > 0;
}

/** Os dados que a pessoa convocada declarou, em rótulo e valor, como a consulta os envia. */
@Component({
  selector: 'sel-dados-declarados',
  standalone: true,
  imports: [ItensDeDadosDeclaradosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-grid form-grid--1col">
      <h2>Dados declarados</h2>
      @if (!secoes()) {
        <p>Os dados declarados ainda não estão disponíveis para consulta.</p>
      } @else if (comConteudo().length === 0) {
        <p>Não há dados declarados para mostrar neste cadastro.</p>
      }
      @for (secao of comConteudo(); track secao.formularioCodigo + secao.codigo) {
        <h3>{{ secao.titulo ?? 'Dados do cadastro' }}</h3>
        @if (secao.itens.length > 0) {
          <sel-itens-de-dados-declarados [itens]="secao.itens" />
        }
        @for (grupo of secao.grupos; track grupo.codigo) {
          <h4>{{ grupo.rotulo }}</h4>
          @for (ocorrencia of grupo.ocorrencias; track ocorrencia.id) {
            <h5>{{ ocorrencia.titulo ?? grupo.rotulo + ', ' + ($index + 1) }}</h5>
            <sel-itens-de-dados-declarados [itens]="ocorrencia.itens" />
          }
        }
      }
    </section>
  `,
})
export class DadosDeclaradosComponent {
  /** Ausente enquanto não há de onde ler os dados, o que é diferente de vazio. */
  readonly secoes = input.required<readonly SecaoDeDadosDeclaradosDto[] | undefined>();
  protected readonly comConteudo = computed(() => (this.secoes() ?? []).filter(temConteudo));
}
