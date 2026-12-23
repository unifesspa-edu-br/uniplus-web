import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { AlertComponent, ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { momentoEmBelem } from './momento';

/** Em que pé está a pré-análise e até quando a pessoa candidata pode reenviar. */
@Component({
  selector: 'sel-situacao-da-pre-analise',
  standalone: true,
  imports: [AlertComponent, ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (preAnalise(); as pre) {
      <ui-valor-em-consulta rotulo="Situação" [valor]="situacao()" />
      <ui-valor-em-consulta
        rotulo="A pessoa candidata pode enviar e reenviar até"
        [valor]="momento(pre.fimDoPrazo)"
      />
      @if (pre.concluidaEm; as conclusao) {
        <ui-valor-em-consulta rotulo="Concluída em" [valor]="momento(conclusao)" />
      }
      @if (pre.temReenvioParaRever) {
        <ui-alert variant="warning" heading="Há reenvio para rever">
          A pessoa candidata enviou algo novo depois da conclusão.
        </ui-alert>
      }
    } @else {
      <p>Os dados da pré-análise deste cadastro ainda não estão disponíveis.</p>
    }
  `,
  host: { class: 'form-grid form-grid--1col' },
})
export class SituacaoDaPreAnaliseComponent {
  private readonly leitura = inject(LeituraDoCadastro);
  protected readonly momento = momentoEmBelem;
  protected readonly preAnalise = computed(() => this.leitura.cadastro()?.preAnalise);
  protected readonly situacao = computed(() =>
    this.leitura.cadastro()?.situacao === SituacaoDoCadastroCodigo.CONCLUIDA
      ? 'Pré-análise concluída'
      : 'Em pré-análise',
  );
}
