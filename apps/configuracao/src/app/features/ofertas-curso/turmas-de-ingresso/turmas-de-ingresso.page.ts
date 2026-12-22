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
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { rotularUnidade, rotuloDoPrograma, rotuloDosTurnos } from '../rotulos-da-oferta';
import { TurmasDeIngressoListaComponent } from './turmas-de-ingresso-lista.component';
import { TurmasDeIngressoStore } from './turmas-de-ingresso.store';

/** As turmas de ingresso de uma oferta de curso, em consulta. */
@Component({
  selector: 'cfg-turmas-de-ingresso-page',
  standalone: true,
  providers: [TurmasDeIngressoStore],
  imports: [
    RouterLink,
    AlertComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    SpinnerComponent,
    TurmasDeIngressoListaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './turmas-de-ingresso.page.html',
  host: { class: 'cfg-page' },
})
export class TurmasDeIngressoPage {
  protected readonly store = inject(TurmasDeIngressoStore);
  private readonly permissoes = inject(PermissoesService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly cabecalho = viewChild.required(PageHeaderComponent);

  /** A lista de ofertas exige a permissão de mantê-las: sem ela não há para onde voltar. */
  protected readonly podeManter = computed(() =>
    this.permissoes.tem(PERMISSAO.configuracao.ofertasCursoManter),
  );
  protected readonly leitura = acompanharLeitura({
    falha: this.store.falha,
    pendente: this.store.carregando,
    recusada: this.store.inexistente,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => this.raiz.querySelector('h1'),
  });
  protected readonly unidade = rotularUnidade;
  protected readonly programa = rotuloDoPrograma;
  protected readonly turnos = rotuloDosTurnos;

  constructor() {
    afterNextRender(() => this.cabecalho().focar());
  }
}
