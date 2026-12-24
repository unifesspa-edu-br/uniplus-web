import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { acompanharLeitura, FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { ConfirmacaoDeRemocaoComponent } from '../../shared/confirmacao-de-remocao';
import { ListasDeConferenciaListaComponent } from './listas-de-conferencia-lista.component';
import { ListasDeConferenciaStore } from './listas-de-conferencia.store';
import { SituacaoDasListas } from './situacao-das-listas';

@Component({
  selector: 'cfg-listas-de-conferencia-page',
  imports: [
    ConfirmacaoDeRemocaoComponent,
    FalhaDeLeituraComponent,
    ListasDeConferenciaListaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './listas-de-conferencia.page.html',
  host: { class: 'cfg-page' },
  providers: [ListasDeConferenciaStore, SituacaoDasListas],
})
export class ListasDeConferenciaPage {
  protected readonly store = inject(ListasDeConferenciaStore);
  protected readonly situacao = inject(SituacaoDasListas);
  protected readonly leitura = acompanharLeitura({
    falha: this.store.mensagemDeErro,
    pendente: this.store.carregando,
    indisponivel: this.situacao.gravando,
    recarregar: () => this.store.recarregar(),
    destino: () => document.getElementById('cfg-listas-de-conferencia-titulo'),
  });
}
