import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  acompanharCatalogo,
  acompanharLeitura,
  AlertComponent,
  destinoAcessivel,
  FalhaDeLeituraComponent,
} from '@uniplus/shared-ui/components';
import { ConfirmacaoDeRemocaoComponent } from '../../shared/confirmacao-de-remocao';
import { TipoFaseFormularioComponent } from './tipo-fase-formulario.component';
import { TiposDeFaseListaComponent } from './tipos-de-fase-lista.component';
import { TiposDeFaseStore } from './tipos-de-fase.store';
import { EdicaoDosTiposDeFase } from './edicao-dos-tipos-de-fase';

const ID_DO_TITULO = 'cfg-tipos-de-fase-list-title';

@Component({
  selector: 'cfg-tipos-de-fase-page',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    TiposDeFaseListaComponent,
    TipoFaseFormularioComponent,
    ConfirmacaoDeRemocaoComponent,
  ],
  providers: [TiposDeFaseStore, EdicaoDosTiposDeFase],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipos-de-fase.page.html',
  host: { class: 'cfg-page' },
})
export class TiposDeFasePage {
  protected readonly store = inject(TiposDeFaseStore);
  protected readonly edicao = inject(EdicaoDosTiposDeFase);
  protected readonly leitura = acompanharLeitura({
    assunto: 'tipos de fase',
    falha: this.store.mensagemDeErro,
    pendente: this.store.carregando,
    indisponivel: this.edicao.gravando,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById(ID_DO_TITULO),
  });

  protected readonly leituraDasUnidades = acompanharCatalogo({
    assunto: 'unidades',
    falha: this.store.unidades.mensagem,
    pendente: this.store.unidades.pendente,
    recarregar: () => this.store.unidades.recarregar(),
    destino: () =>
      destinoAcessivel(
        document.querySelector<HTMLElement>('select[formcontrolname="unidadeSugeridaId"]'),
        document.getElementById(ID_DO_TITULO),
      ),
  });
}
