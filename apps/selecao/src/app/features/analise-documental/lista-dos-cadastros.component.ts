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
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { FiltroDosCadastros, LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  ListFooterComponent,
  RecusaNoDialogoComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { AcessoAAnalise, fimDoAcesso } from './acesso-a-analise';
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
import { MarcacaoDeCadastros } from './marcacao-de-cadastros';
import { quantidadeDeCadastros } from './regras-para-assumir';
import { RegrasDaBancaComponent } from './regras-da-banca.component';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';
import { TabelaDosCadastrosComponent } from './tabela-dos-cadastros.component';

const AGUARDE_O_ENVIO = 'Aguarde o envio anterior terminar.';
const HA_ENVIO_SEM_CONFIRMACAO =
  'Há um envio sem confirmação. Repita-o antes de assumir outro cadastro.';
const CADASTRO_ASSUMIDO = 'Cadastro assumido. Ele está com você.';

/**
 * Os cadastros da banca e o que se faz com eles. Só existe enquanto a pessoa tem acesso à banca:
 * quando o acesso termina ele é destruído, e com ele tudo o que foi lido e digitado.
 */
@Component({
  selector: 'sel-lista-dos-cadastros',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ListFooterComponent,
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
  templateUrl: './lista-dos-cadastros.component.html',
})
export class ListaDosCadastrosComponent {
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  /** O título da página, para onde o foco vai depois de uma nova tentativa que deu certo. */
  readonly destinoDoFoco = input.required<() => HTMLElement | null>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');
  private readonly acesso = inject(AcessoAAnalise);
  protected readonly trabalho = inject(TRABALHO_DA_BANCA);
  protected readonly estado = inject(EstadoDaAnalise);
  protected readonly assuncao = inject(AssuncaoDeCadastro);
  protected readonly marcacao = inject(MarcacaoDeCadastros);
  private readonly atribuicao = inject(AtribuicaoDeCadastros);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly concluido = signal('');
  protected readonly idDoImpedimentoGeral = 'impedimento-para-assumir';
  protected readonly opcoesLimite = OPCOES_DE_CADASTROS_POR_PAGINA;
  private readonly fim = computed(() =>
    fimDoAcesso({
      daLeitura: this.estado.recusaDaLeitura(),
      aoAssumir: this.assuncao.envio.recusa()?.problema ?? null,
      aoAtribuir: this.atribuicao.envio.recusa()?.problema ?? null,
    }),
  );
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
    destino: () => this.destinoDoFoco()(),
  });
  protected readonly leituraDaBusca = acompanharLeitura({
    assunto: 'busca de cadastros',
    falha: this.estado.busca.falha,
    pendente: this.estado.busca.carregando,
    recarregar: () => this.estado.busca.tentarNovamente(),
    destino: () => this.destinoDoFoco()(),
  });
  protected readonly leituraDoResumo = acompanharLeitura({
    assunto: 'regras da banca',
    falha: this.estado.falhaDoResumo,
    pendente: this.estado.carregandoResumo,
    recarregar: () => this.estado.recarregarResumo(),
    destino: () => this.destinoDoFoco()(),
  });

  constructor() {
    effect(() => {
      const fim = this.fim();
      if (fim) untracked(() => this.acesso.encerrar(fim));
    });
    // Voltar sozinha à primeira página também é trocar de página.
    effect(() => {
      if (this.estado.lista.recomecou()) untracked(() => this.marcacao.limpar());
    });
  }

  protected filtrar(mudanca: Partial<FiltroDosCadastros>): void {
    this.trocarDeLeitura();
    this.estado.filtrar(mudanca);
  }

  protected paginaAnterior(): void {
    this.trocarDeLeitura();
    this.estado.lista.paginaAnterior();
  }

  protected proximaPagina(): void {
    this.trocarDeLeitura();
    this.estado.lista.proximaPagina();
  }

  protected trocarLimite(limite: number | null): void {
    if (limite === null) return;
    this.trocarDeLeitura();
    this.estado.lista.trocarLimite(limite);
  }

  protected atualizarLista(): void {
    this.esquecerAConfirmacao();
    this.estado.atualizar();
  }

  protected concluirAtribuicao(pedido: PedidoDaAtribuicao): void {
    this.marcacao.limpar();
    this.anunciar(textoDaAtribuicao(pedido));
    this.estado.atualizar();
    this.focarDepoisDeMostrar(() => this.areaDoResultado().nativeElement);
  }

  /** Relê depois de uma recusa; quando ela já encerrou o acesso, não há o que ler. */
  protected relerDepoisDaRecusa(): void {
    if (!this.fim()) this.estado.atualizar();
  }

  /** O botão some com o aviso de lista vazia: o foco vai para o primeiro filtro. */
  protected limparFiltros(): void {
    this.filtrar(SEM_FILTRO);
    this.focarDepoisDeMostrar(() =>
      this.host.nativeElement.querySelector<HTMLElement>('sel-filtros-dos-cadastros select'),
    );
  }

  protected pedirParaAssumir(linha: LinhaDoCadastro): void {
    void this.assumir({ local: this.local(), avaliacaoId: linha.avaliacaoId });
  }

  protected async assumir(cadastro: CadastroEmAssuncao): Promise<void> {
    this.concluido.set('');
    const acionado = document.activeElement;
    const desfecho = await this.assuncao.envio.enviar(cadastro);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') this.confirmar(cadastro);
    if (desfecho !== 'sem-confirmacao') this.relerDepoisDaRecusa();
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

  private confirmar({ avaliacaoId }: CadastroEmAssuncao): void {
    const nome = this.assuncao.nomeNaTela(avaliacaoId);
    this.anunciar(nome ? `Cadastro assumido: ${nome}. Ele está com você.` : CADASTRO_ASSUMIDO);
  }

  private anunciar(texto: string): void {
    this.concluido.set(texto);
    this.anunciador.dizer(texto);
  }

  /** A confirmação cita a pessoa: não sobrevive à leitura que ela não provocou. */
  protected esquecerAConfirmacao(): void {
    this.concluido.set('');
    this.anunciador.dizer('');
  }

  private trocarDeLeitura(): void {
    this.marcacao.limpar();
    this.esquecerAConfirmacao();
  }

  private focarDepoisDeMostrar(destino: () => HTMLElement | null): void {
    afterNextRender(() => destino()?.focus(), { injector: this.injector });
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
