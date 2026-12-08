import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { instanteLegivelComSegundos } from '../wizard/shared/fuso-institucional';
import {
  datasAlteradas,
  identificadorDaData,
  type CampoDaData,
  type DatasDaParte,
} from './datas-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Component({
  selector: 'sel-resumo-das-datas-alteradas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .ligacao {
        background: none;
        border: 0;
        color: var(--text-link);
        cursor: pointer;
        font: inherit;
        padding: 0;
        text-decoration: underline;
      }
    `,
  ],
  template: `
    <section aria-labelledby="retificacao-resumo-titulo">
      <h2 id="retificacao-resumo-titulo">O que muda</h2>
      <div aria-live="polite" aria-atomic="true">
        @if (alteracoes().length === 0) {
          <p>Nenhuma data muda.</p>
        } @else {
          <ul>
            @for (
              alteracao of alteracoes();
              track alteracao.parte + '-' + alteracao.posicao + '-' + alteracao.campo
            ) {
              <li>
                <button type="button" class="ligacao" (click)="focar(alteracao, alteracao.campo)">
                  {{ alteracao.parte === 'fase' ? 'Fase' : 'Etapa' }}: {{ alteracao.nome }} —
                  {{ alteracao.campo === 'inicio' ? 'início' : 'fim' }}</button
                >: {{ legivel(alteracao.antes) }} → {{ legivel(alteracao.depois) }}
              </li>
            }
          </ul>
        }
      </div>
      <p>A conferência final é feita pelo servidor no envio.</p>
    </section>
  `,
})
export class ResumoDasDatasAlteradasComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly documento = inject(DOCUMENT);
  protected focar(parte: DatasDaParte, campo: CampoDaData): void {
    const entrada = this.documento.getElementById(identificadorDaData(parte, campo));
    entrada?.focus();
    entrada?.scrollIntoView({ block: 'nearest' });
  }
  protected readonly alteracoes = computed(() => {
    const base = this.edicao.base();
    const documento = this.edicao.documento();
    return base && documento ? datasAlteradas(base.documento, documento) : [];
  });
  protected legivel(instante: string | null | undefined): string {
    return instante == null ? 'sem data' : instanteLegivelComSegundos(instante);
  }
}
