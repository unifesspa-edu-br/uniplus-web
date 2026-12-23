import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';
import { type CampoDaData, type DatasDaParte } from './datas-da-retificacao';
import { identificadorDaData, nomeDaData, nomeDaParte } from './campos-da-retificacao';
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
      <h2 class="form-section__title" id="retificacao-resumo-titulo">O que muda</h2>
      <div aria-live="polite" aria-atomic="true">
        @if (alteracoes().length === 0) {
          <p>
            @if (arquivoCompleto()) {
              Nenhuma data muda nas fases e etapas que a versão publicada já tem.
            } @else {
              Nenhuma data muda.
            }
          </p>
        } @else {
          <ul class="u-list">
            @for (
              alteracao of alteracoes();
              track alteracao.parte + '-' + alteracao.posicao + '-' + alteracao.campo
            ) {
              <li>
                @if (arquivoCompleto()) {
                  {{ nomeDaParte(alteracao, ': ') }} — {{ nomeDaData(alteracao.campo) }}
                } @else {
                  <button type="button" class="ligacao" (click)="focar(alteracao, alteracao.campo)">
                    {{ nomeDaParte(alteracao, ': ') }} — {{ nomeDaData(alteracao.campo) }}
                  </button>
                }
                : {{ legivel(alteracao.antes) }} → {{ legivel(alteracao.depois) }}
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
  protected readonly alteracoes = this.edicao.alteracoes;
  protected readonly arquivoCompleto = this.edicao.arquivoCompleto;
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly nomeDaData = nomeDaData;
  protected readonly legivel = dataLegivelDaRetificacao;
}
