import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { ConsultaDaListaComponent } from './consulta-da-lista.component';
import { FormularioDaListaComponent } from './formulario-da-lista.component';
import { GravacaoDaLista } from './gravacao-da-lista';
import { FormularioDaLista } from './lista-de-conferencia-form';
import { ListaDeConferenciaStore } from './lista-de-conferencia.store';

/** A lista precisa continuar na tela quando o aviso de falha sai: é para onde o foco volta. */
const titulo = () => document.getElementById('cfg-lista-titulo');

@Component({
  selector: 'cfg-lista-de-conferencia-page',
  imports: [
    RouterLink,
    AlertComponent,
    FalhaDeLeituraComponent,
    SpinnerComponent,
    TagComponent,
    ConsultaDaListaComponent,
    FormularioDaListaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-conferencia.page.html',
  host: { class: 'cfg-page' },
  providers: [ListaDeConferenciaStore, FormularioDaLista, GravacaoDaLista],
})
export class ListaDeConferenciaPage {
  protected readonly store = inject(ListaDeConferenciaStore);
  protected readonly gravacao = inject(GravacaoDaLista);
  private readonly permissoes = inject(PermissoesService);
  protected readonly manter = computed(() =>
    this.permissoes.tem(PERMISSAO.configuracao.listasDeConferenciaManter),
  );
  protected readonly criacao = this.store.id === null;
  protected readonly leitura = acompanharLeitura({
    falha: this.store.mensagemDeErro,
    pendente: this.store.carregando,
    recarregar: () => this.store.recarregar(),
    destino: titulo,
  });
  protected readonly leituraDoCatalogo = acompanharLeitura({
    assunto: 'catálogo de dados',
    falha: this.store.falhaDoCatalogo,
    pendente: this.store.carregandoOCatalogo,
    recarregar: () => this.store.recarregarCatalogo(),
    destino: titulo,
  });

  protected salvar(): void {
    const { id } = this.store;
    if (id === null) this.gravacao.criar();
    else this.gravacao.atualizar(id, () => this.store.recarregar());
  }
}
