import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { FiltroDosCadastros, LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  ListFooterComponent,
  PageHeaderComponent,
  RecusaNoDialogoComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { rotaDoAcompanhamento } from '../acompanhamento/processo/aba-do-processo';
import { AssuncaoDeCadastro, type CadastroEmAssuncao } from './assuncao-de-cadastro';
import {
  AtribuicaoDeCadastros,
  textoDaAtribuicao,
  type PedidoDaAtribuicao,
} from './atribuicao-de-cadastros';
import { BarraDaAtribuicaoComponent } from './barra-da-atribuicao.component';
import { BuscaNosCadastrosComponent } from './busca-nos-cadastros.component';
import { EstadoDaAnalise, OPCOES_DE_CADASTROS_POR_PAGINA, SEM_FILTRO } from './estado-da-analise';
import { FiltrosDosCadastrosComponent } from './filtros-dos-cadastros.component';
import { podeConduzir, type LinhaDoCadastro } from './linha-do-cadastro';
import { avisoDeListaVazia, nenhumDisponivel, temFiltro } from './lista-vazia';
import { localDaRota } from './local-da-rota';
import { MarcacaoDeCadastros } from './marcacao-de-cadastros';
import { quantidadeDeCadastros } from './regras-para-assumir';
import { RegrasDaBancaComponent } from './regras-da-banca.component';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';
import { TabelaDosCadastrosComponent } from './tabela-dos-cadastros.component';

const AGUARDE_O_ENVIO = 'Aguarde o envio anterior terminar.';
const HA_ENVIO_SEM_CONFIRMACAO =
  'Há um envio sem confirmação. Repita-o antes de assumir outro cadastro.';

@Component({
  selector: 'sel-analise-documental-page',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ListFooterComponent,
    PageHeaderComponent,
    RegiaoDeAvisoComponent,
    SpinnerComponent,
    RecusaNoDialogoComponent,
    BarraDaAtribuicaoComponent,
    BuscaNosCadastrosComponent,
    FiltrosDosCadastrosComponent,
    RegrasDaBancaComponent,
    TabelaDosCadastrosComponent,
  ],
  providers: [EstadoDaAnalise, AssuncaoDeCadastro, MarcacaoDeCadastros, AtribuicaoDeCadastros],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analise-documental.page.html',
})
export class AnaliseDocumentalPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');
  protected readonly trabalho = inject(TRABALHO_DA_BANCA);
  protected readonly estado = inject(EstadoDaAnalise);
  protected readonly assuncao = inject(AssuncaoDeCadastro);
  protected readonly marcacao = inject(MarcacaoDeCadastros);
  private readonly atribuicao = inject(AtribuicaoDeCadastros);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly concluido = signal('');
  protected readonly idDoImpedimentoGeral = 'impedimento-para-assumir';
  protected readonly opcoesLimite = OPCOES_DE_CADASTROS_POR_PAGINA;
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly rotaDaBanca = computed(() => this.trabalho.rota(this.local()));
  protected readonly vazio = computed(() => avisoDeListaVazia(this.estado.filtro()));
  protected readonly impedimentoGeral = computed(() => {
    if (this.assuncao.envio.enviando()) return AGUARDE_O_ENVIO;
    return this.assuncao.envio.semConfirmacao() ? HA_ENVIO_SEM_CONFIRMACAO : null;
  });
  protected readonly semCadastroDisponivel = computed(() => this.nadaParaAssumir());
  protected readonly situacaoDaLista = computed(() => this.textoDaSituacao());
  protected readonly podeConduzir = computed(() =>
    podeConduzir({ trabalho: this.trabalho, resumo: this.estado.resumo() }),
  );
  /** Só afirma que a lista mudou depois que a releitura terminou bem. */
  protected readonly complementoDaRecusa = computed(() =>
    this.estado.relida() && !this.assuncao.recusa().incerta ? 'A lista foi atualizada.' : '',
  );
  protected readonly textoIncerto = computed(
    () => `${this.assuncao.envio.aviso()} O sistema não assume o mesmo cadastro duas vezes.`,
  );
  protected readonly leituraDaLista = acompanharLeitura({
    assunto: 'cadastros',
    falha: computed(() => {
      const situacao = this.estado.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.estado.lista.carregando,
    recarregar: () => this.estado.lista.tentarNovamente(),
    destino: () => this.titulo(),
  });
  protected readonly leituraDaBusca = acompanharLeitura({
    assunto: 'busca de cadastros',
    falha: this.estado.busca.falha,
    pendente: this.estado.busca.carregando,
    recarregar: () => this.estado.busca.tentarNovamente(),
    destino: () => this.titulo(),
  });
  protected readonly leituraDoResumo = acompanharLeitura({
    assunto: 'regras da banca',
    falha: this.estado.falhaDoResumo,
    pendente: this.estado.carregandoResumo,
    recarregar: () => this.estado.recarregarResumo(),
    destino: () => this.titulo(),
  });

  constructor() {
    effect(() => {
      const local = this.local();
      untracked(() => this.abrir(local));
    });
    effect(() => {
      const acesso = this.estado.acesso();
      if (acesso === 'sem-acesso' || acesso === 'inscrito') untracked(() => this.recuperarFoco());
    });
    // Voltar sozinha à primeira página também é trocar de página.
    effect(() => {
      if (this.estado.lista.recomecou()) untracked(() => this.marcacao.limpar());
    });
  }

  protected filtrar(mudanca: Partial<FiltroDosCadastros>): void {
    this.concluido.set('');
    this.marcacao.limpar();
    this.estado.filtrar(mudanca);
  }

  protected paginaAnterior(): void {
    this.marcacao.limpar();
    this.estado.lista.paginaAnterior();
  }

  protected proximaPagina(): void {
    this.marcacao.limpar();
    this.estado.lista.proximaPagina();
  }

  protected trocarLimite(limite: number | null): void {
    if (limite === null) return;
    this.marcacao.limpar();
    this.estado.lista.trocarLimite(limite);
  }

  protected concluirAtribuicao(pedido: PedidoDaAtribuicao): void {
    this.marcacao.limpar();
    this.anunciar(textoDaAtribuicao(pedido));
    this.estado.atualizar();
    this.focarDepoisDeMostrar(() => this.areaDoResultado().nativeElement);
  }

  /** O botão some com o aviso de lista vazia: o foco vai para o primeiro filtro. */
  protected limparFiltros(): void {
    this.filtrar(SEM_FILTRO);
    this.focarDepoisDeMostrar(() =>
      this.host.nativeElement.querySelector<HTMLElement>('sel-filtros-dos-cadastros select'),
    );
  }

  protected pedirParaAssumir(linha: LinhaDoCadastro): void {
    const { avaliacaoId, descricao } = linha;
    void this.assumir({ local: this.local(), avaliacaoId, descricao });
  }

  protected async assumir(cadastro: CadastroEmAssuncao): Promise<void> {
    this.concluido.set('');
    const acionado = document.activeElement;
    const desfecho = await this.assuncao.envio.enviar(cadastro);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') this.confirmar(cadastro);
    if (desfecho !== 'sem-confirmacao') this.estado.atualizar();
    this.focarOResultado(acionado);
  }

  /**
   * O botão acionado pode sair da tabela, e o aviso recebe o foco. Quem já foi para outro controle
   * enquanto o pedido corria continua onde está.
   */
  private focarOResultado(acionado: Element | null): void {
    const atual = document.activeElement;
    if (atual !== acionado && atual !== document.body) return;
    this.focarDepoisDeMostrar(() => this.areaDoResultado().nativeElement);
  }

  private abrir(local: LocalDaBancaDeAvaliacao): void {
    this.assuncao.envio.descartar();
    this.atribuicao.envio.descartar();
    this.marcacao.limpar();
    this.concluido.set('');
    this.anunciador.dizer('');
    this.estado.iniciar(local);
  }

  private confirmar(cadastro: CadastroEmAssuncao): void {
    this.anunciar(`Cadastro assumido: ${cadastro.descricao}. Ele está com você.`);
  }

  private anunciar(texto: string): void {
    this.concluido.set(texto);
    this.anunciador.dizer(texto);
  }

  private focarDepoisDeMostrar(destino: () => HTMLElement | null): void {
    afterNextRender(() => destino()?.focus(), { injector: this.injector });
  }

  /** A recusa troca o conteúdo: se o controle focado saiu com ele, o foco vai para o título. */
  private recuperarFoco(): void {
    this.focarDepoisDeMostrar(() =>
      document.activeElement === document.body ? this.titulo() : null,
    );
  }

  private titulo(): HTMLElement | null {
    return this.host.nativeElement.querySelector('h1');
  }

  private nadaParaAssumir(): boolean {
    const { anterior, proximo } = this.estado.lista.cursores();
    const listaInteira = anterior === null && proximo === null;
    return (
      !this.estado.busca.ativa() &&
      this.trabalho.seAssume &&
      listaInteira &&
      !temFiltro(this.estado.filtro()) &&
      nenhumDisponivel(this.estado.lista.itens())
    );
  }

  private textoDaSituacao(): string {
    // A busca diz o andamento e a quantidade dela por escrito.
    if (this.estado.busca.ativa()) return '';
    if (this.estado.lista.carregando()) return 'Carregando os cadastros';
    const quantidade = this.estado.linhas().length;
    // A lista vazia tem aviso próprio, que já se anuncia.
    return quantidade === 0 ? '' : `${quantidadeDeCadastros(quantidade)} na página`;
  }
}
