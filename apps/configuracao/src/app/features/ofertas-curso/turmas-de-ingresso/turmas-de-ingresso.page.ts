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
import { TurmaDeIngressoDto } from '@uniplus/shared-data/configuracao';
import {
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { ConfirmacaoDeRemocaoComponent } from '../../../shared/confirmacao-de-remocao';
import { devolverFocoDaLista } from '../../../shared/foco';
import { rotularUnidade, rotuloDoPrograma, rotuloDosTurnos } from '../rotulos-da-oferta';
import { EdicaoDasTurmas } from './edicao-das-turmas';
import { TurmaDeIngressoFormularioComponent } from './turma-de-ingresso-formulario.component';
import {
  ID_DO_CADASTRO_DE_TURMA,
  TurmasDeIngressoListaComponent,
} from './turmas-de-ingresso-lista.component';
import { TurmasDeIngressoStore } from './turmas-de-ingresso.store';

const ID_DO_TITULO = 'cfg-turmas-titulo';

/** As turmas de ingresso de uma oferta de curso; alterá-las exige manter ofertas. */
@Component({
  selector: 'cfg-turmas-de-ingresso-page',
  standalone: true,
  providers: [TurmasDeIngressoStore, EdicaoDasTurmas],
  imports: [
    RouterLink,
    AlertComponent,
    ConfirmacaoDeRemocaoComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    SpinnerComponent,
    TurmaDeIngressoFormularioComponent,
    TurmasDeIngressoListaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './turmas-de-ingresso.page.html',
  host: { class: 'cfg-page' },
})
export class TurmasDeIngressoPage {
  protected readonly store = inject(TurmasDeIngressoStore);
  protected readonly edicao = inject(EdicaoDasTurmas);
  private readonly permissoes = inject(PermissoesService);
  private readonly titulo = viewChild.required<ElementRef<HTMLHeadingElement>>('tituloDaPagina');

  /** A lista de ofertas exige a permissão de mantê-las: sem ela não há para onde voltar. */
  protected readonly podeManter = computed(() =>
    this.permissoes.tem(PERMISSAO.configuracao.ofertasCursoManter),
  );
  /** O formulário diz quanto a soma das turmas pode alcançar: sem a oferta lida, não se abre. */
  protected readonly podeAlterar = computed(
    () => this.podeManter() && this.store.oferta() !== null,
  );
  protected readonly leitura = acompanharLeitura({
    falha: this.store.falha,
    pendente: this.store.carregando,
    recusada: this.store.inexistente,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => this.titulo().nativeElement,
    registro: this.store.ofertaId,
  });
  protected readonly unidade = rotularUnidade;
  protected readonly programa = rotuloDoPrograma;
  protected readonly turnos = rotuloDosTurnos;
  /** É da página: a lista sai da tela se a oferta deixa de existir ou a releitura falha. */
  private readonly foco = devolverFocoDaLista({
    gravando: this.edicao.gravando,
    carregando: this.store.carregando,
    atributoDaLinha: 'data-turma-id',
    idDoTitulo: ID_DO_TITULO,
    idDoCadastro: ID_DO_CADASTRO_DE_TURMA,
  });

  constructor() {
    afterNextRender(() => this.titulo().nativeElement.focus());
  }

  protected cadastrar(): void {
    this.foco.registrar(null);
    this.edicao.abrirCadastro();
  }

  protected editar(turma: TurmaDeIngressoDto): void {
    this.foco.registrar({ acao: 'editar', id: turma.id });
    this.edicao.abrirEdicao(turma);
  }

  protected remover(turma: TurmaDeIngressoDto): void {
    this.foco.registrar({ acao: 'remover', id: turma.id });
    this.edicao.pedirRemocao(turma);
  }
}
