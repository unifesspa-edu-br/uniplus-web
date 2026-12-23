import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  acompanharCatalogo,
  acompanharLeitura,
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { EdicaoDaModalidade } from './edicao-da-modalidade';
import { ModalidadeEstruturaComponent } from './modalidade-estrutura.component';
import { ModalidadeFormularioComponent } from './modalidade-formulario.component';
import { ModalidadeStore } from './modalidade.store';

const ID_DO_TITULO = 'cfg-modalidade-titulo';

@Component({
  selector: 'cfg-modalidade-page',
  standalone: true,
  providers: [ModalidadeStore, EdicaoDaModalidade],
  imports: [
    RouterLink,
    AlertComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    SpinnerComponent,
    ModalidadeEstruturaComponent,
    ModalidadeFormularioComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modalidade.page.html',
  host: { class: 'cfg-page' },
})
export class ModalidadePage {
  protected readonly store = inject(ModalidadeStore);
  protected readonly edicao = inject(EdicaoDaModalidade);
  private readonly permissoes = inject(PermissoesService);
  protected readonly podeManter = computed(() =>
    this.permissoes.tem(PERMISSAO.configuracao.modalidadesManter),
  );
  protected readonly leitura = acompanharLeitura({
    assunto: 'modalidade',
    falha: this.store.falhaAoCarregar,
    pendente: this.store.carregando,
    recusada: this.store.inexistente,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById(ID_DO_TITULO),
  });
  protected readonly leituraDosDados = acompanharLeitura({
    assunto: 'dados das regras',
    falha: computed(() =>
      this.store.catalogoComErro() && !this.store.recusaDosDados()
        ? 'A descrição completa da regra não está disponível.'
        : null,
    ),
    pendente: this.store.catalogo.isLoading,
    recusada: computed(() => this.store.recusaDosDados() !== null),
    recarregar: () => this.store.catalogo.reload(),
    destino: () => document.getElementById('cfg-modalidade-quem-concorre'),
  });
  protected readonly leituraDasOpcoes = acompanharCatalogo({
    assunto: 'modalidades de referência',
    falha: computed(() =>
      this.store.opcoesComErro()
        ? 'Os nomes das modalidades citadas não estão disponíveis; aparecem os códigos.'
        : null,
    ),
    pendente: this.store.carregandoOpcoes,
    recarregar: () => this.store.recarregarOpcoes(),
    destino: () => document.getElementById('cfg-modalidade-vagas'),
  });
  private readonly tituloPagina =
    viewChild.required<ElementRef<HTMLHeadingElement>>('tituloPagina');
  constructor() {
    afterNextRender(() => this.tituloPagina().nativeElement.focus());
  }
  protected aoClicarEmVoltar(evento: Event): void {
    if (this.edicao.salvando()) evento.preventDefault();
  }
}
