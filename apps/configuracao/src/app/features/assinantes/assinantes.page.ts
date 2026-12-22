import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { AssinanteDto } from '@uniplus/shared-data/configuracao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { devolverFocoDaLista } from '../../shared/foco';
import { AcoesSobreAssinantes } from './acoes-sobre-assinantes';
import { AssinanteFormularioComponent } from './assinante-formulario.component';
import {
  AssinantesListaComponent,
  ID_DO_CADASTRO_DE_ASSINANTE,
  ID_DO_TITULO_DA_LISTA,
} from './assinantes-lista.component';
import { AssinantesStore } from './assinantes.store';
import { CadastroDeAssinante } from './cadastro-de-assinante';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';

/** O cadastro de quem pode assinar documentos, uma unidade por vez. */
@Component({
  selector: 'cfg-assinantes-page',
  standalone: true,
  providers: [AssinantesStore, EscritaDosAssinantes, CadastroDeAssinante, AcoesSobreAssinantes],
  imports: [
    AlertComponent,
    AssinanteFormularioComponent,
    AssinantesListaComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assinantes.page.html',
  host: { class: 'cfg-page' },
})
export class AssinantesPage {
  protected readonly store = inject(AssinantesStore);
  protected readonly cadastro = inject(CadastroDeAssinante);
  protected readonly escrita = inject(EscritaDosAssinantes);
  private readonly acoes = inject(AcoesSobreAssinantes);
  private readonly titulo = viewChild.required<ElementRef<HTMLHeadingElement>>('tituloDaPagina');

  protected readonly leituraDosPerfis = acompanharLeitura({
    falha: this.store.falhaDosPerfis,
    pendente: this.store.carregandoPerfis,
    recarregar: () => this.store.recarregarPerfis(),
    destino: () => this.titulo().nativeElement,
  });
  protected readonly leitura = acompanharLeitura({
    falha: this.store.falha,
    pendente: this.store.carregando,
    recusada: this.store.semAcesso,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => this.titulo().nativeElement,
  });
  private readonly foco = devolverFocoDaLista({
    gravando: this.escrita.gravando,
    carregando: this.store.carregando,
    atributoDaLinha: 'data-assinante-id',
    idDoTitulo: ID_DO_TITULO_DA_LISTA,
    idDoCadastro: ID_DO_CADASTRO_DE_ASSINANTE,
  });

  constructor() {
    afterNextRender(() => this.titulo().nativeElement.focus());
  }

  protected escolherUnidade(evento: Event): void {
    this.escrita.anuncio.set('');
    this.store.escolher((evento.target as HTMLSelectElement).value || null);
  }

  protected cadastrar(): void {
    this.foco.registrar(null);
    this.cadastro.abrir();
  }

  protected reenviar(assinante: AssinanteDto): void {
    this.foco.registrar({ acao: 'reenviar', id: assinante.id });
    this.acoes.reenviarConvite(assinante);
  }
}
