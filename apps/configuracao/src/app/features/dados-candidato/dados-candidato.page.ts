import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  DadoCandidatoDto,
  fornecerVocabularioDeTiposDoDado,
} from '@uniplus/shared-data/configuracao';
import { acompanharLeitura, FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { ConfirmacaoDeRemocaoComponent } from '../../shared/confirmacao-de-remocao';
import {
  AprovacaoDoCatalogo,
  SolicitacaoDaProtecaoDialogComponent,
} from '../../shared/protecao-do-catalogo';
import { EdicaoDoDado } from './edicao-do-dado';
import { EdicaoDosDados } from './edicao-dos-dados';
import { DadoDetalheComponent } from './dado-detalhe.component';
import { DadoDetalheStore } from './dado-detalhe.store';
import { DadoDrawerComponent } from './dado-drawer.component';
import { DadoEmEdicaoStore } from './dado-em-edicao.store';
import { DadosCandidatoListaComponent } from './dados-candidato-lista.component';
import { DadosCandidatoStore } from './dados-candidato.store';
import { ID_DO_TITULO_DA_LISTA } from './ids-do-dado';

/**
 * O catálogo de dados do candidato (ADR-0136): a lista com filtro por origem e situação, o detalhe,
 * a criação de dado declarado, derivado e agregado e a edição, que abre logo depois de criar.
 */
@Component({
  selector: 'cfg-dados-candidato-page',
  imports: [
    ConfirmacaoDeRemocaoComponent,
    FalhaDeLeituraComponent,
    DadoDetalheComponent,
    DadoDrawerComponent,
    DadosCandidatoListaComponent,
    SolicitacaoDaProtecaoDialogComponent,
  ],
  providers: [
    fornecerVocabularioDeTiposDoDado(),
    AprovacaoDoCatalogo,
    DadosCandidatoStore,
    DadoDetalheStore,
    DadoEmEdicaoStore,
    EdicaoDoDado,
    EdicaoDosDados,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dados-candidato.page.html',
  host: { class: 'cfg-page' },
})
export class DadosCandidatoPage {
  private readonly injector = inject(Injector);
  protected readonly store = inject(DadosCandidatoStore);
  protected readonly detalhe = inject(DadoDetalheStore);
  protected readonly edicao = inject(EdicaoDosDados);
  protected readonly aprovacao = inject(AprovacaoDoCatalogo);
  protected readonly solicitacaoAberta = signal(false);
  private readonly lista = viewChild(DadosCandidatoListaComponent);

  protected readonly pendente = computed(() => this.store.carregando() || this.edicao.gravando());
  protected readonly leitura = acompanharLeitura({
    assunto: 'dados',
    falha: this.store.mensagemDeErro,
    pendente: this.store.carregando,
    indisponivel: this.edicao.gravando,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById(ID_DO_TITULO_DA_LISTA),
  });
  /** A situação de aprovação só decide o botão "Enviar solicitação"; a falha avisa que ele não pode aparecer. */
  protected readonly leituraDaAprovacao = acompanharLeitura({
    assunto: 'itens que aguardam a proteção de dados',
    falha: computed(() =>
      this.aprovacao.comErro()
        ? 'O botão “Enviar solicitação” fica fora da tela até esta leitura ser refeita.'
        : null,
    ),
    pendente: this.aprovacao.pendente,
    recarregar: () => this.aprovacao.carregar(),
    destino: () => document.getElementById(ID_DO_TITULO_DA_LISTA),
  });

  protected editarDoDetalhe(dado: DadoCandidatoDto): void {
    this.detalhe.fechar();
    this.edicao.abrirEdicao(dado.id);
  }

  protected aceitarDoDetalhe(dado: DadoCandidatoDto): void {
    this.lista()?.registrarAceiteDoDetalhe(dado);
    this.detalhe.fechar();
    this.edicao.pedirAceite(dado);
  }

  /** O foco vai ao título só depois do fechamento do diálogo, que devolveria o foco ao botão que some com a releitura. */
  protected aposEnviarSolicitacao(): void {
    this.edicao.recarregar();
    afterNextRender(() => document.getElementById(ID_DO_TITULO_DA_LISTA)?.focus(), {
      injector: this.injector,
    });
  }
}
