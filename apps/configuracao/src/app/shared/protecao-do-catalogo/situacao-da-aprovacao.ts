import {
  SituacaoDaAprovacaoCodigo,
  type AprovacaoDaProtecaoDto,
} from '@uniplus/shared-data/configuracao';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TagComponent, type UiTagVariant } from '@uniplus/shared-ui/components';

const VARIANTES: Readonly<Record<SituacaoDaAprovacaoCodigo, UiTagVariant>> = {
  PENDENTE: 'warning',
  SOLICITADA: 'info',
  APROVADA: 'success',
  AJUSTE_RECOMENDADO: 'warning',
  DEVOLVIDA: 'danger',
};

/**
 * Onde o item do catálogo está no circuito de aprovação da proteção de dados. A situação sai
 * sempre como texto; o ajuste recomendado traz a classificação que a proteção de dados indicou, e
 * ele e a devolução trazem a justificativa quando houver. Na lista só a tag aparece.
 */
@Component({
  selector: 'cfg-situacao-da-aprovacao',
  standalone: true,
  imports: [TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-tag [variant]="variante()">{{ situacao().rotulo }}</ui-tag>
    @if (!emLista()) {
      @if (recomendada(); as classificacao) {
        <div class="table-responsive__meta">Classificação recomendada: {{ classificacao }}</div>
      }
      @if (justificativa(); as texto) {
        <div class="table-responsive__meta cfg-justificativa">Justificativa: {{ texto }}</div>
      }
    }
  `,
})
export class SituacaoDaAprovacaoComponent {
  readonly situacao = input.required<AprovacaoDaProtecaoDto['situacao']>();
  readonly classificacaoRecomendada = input<{ readonly rotulo: string } | null>(null);
  readonly justificativa = input<string | null>(null);
  /** Na célula da lista a situação ocupa uma linha só: sem a recomendação nem a justificativa, que ficam no detalhe. */
  readonly emLista = input(false);

  protected readonly variante = computed(() => VARIANTES[this.situacao().codigo]);
  protected readonly recomendada = computed(() => {
    const classificacao = this.classificacaoRecomendada();
    return this.situacao().codigo === SituacaoDaAprovacaoCodigo.AJUSTE_RECOMENDADO && classificacao
      ? classificacao.rotulo
      : null;
  });
}
