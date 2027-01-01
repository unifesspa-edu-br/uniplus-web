import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { motivoDaRecusa } from '@uniplus/shared-core/http';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { focarOResultado } from '../../../foco-no-resultado';
import { OPCOES_DE_CADASTROS_POR_PAGINA } from '../estado-da-analise';
import { NOME_NAO_DISPONIVEL } from '../linha-do-cadastro';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { ReexamesDaBanca } from './reexames-da-banca';

@Component({
  selector: 'sel-reexames-da-banca',
  standalone: true,
  imports: [RouterLink, AlertComponent, FalhaDeLeituraComponent, ListFooterComponent],
  providers: [ReexamesDaBanca],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reexames-da-banca.component.html',
})
export class ReexamesDaBancaComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly reexames = inject(ReexamesDaBanca);
  private readonly injector = inject(Injector);
  /** O controle da seção que pediu a última leitura; a recusa pode tirá-lo da tela. */
  private acionado: Element | null = null;
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  protected readonly nomeNaoDisponivel = NOME_NAO_DISPONIVEL;
  protected readonly lista = this.reexames.lista;
  protected readonly aparece = this.reexames.aparece;
  protected readonly acessoNegado = this.reexames.acessoNegado;
  protected readonly opcoesLimite = OPCOES_DE_CADASTROS_POR_PAGINA;
  protected readonly rotaDaBanca = computed(() => rotaDaAnaliseDocumental(this.local()));
  protected readonly leitura = acompanharLeitura({
    assunto: 'reexames da banca',
    falha: computed(() => {
      const problema = this.lista.problem();
      if (this.acessoNegado() && problema) return motivoDaRecusa(problema);
      const situacao = this.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    registro: computed(() => JSON.stringify(this.local())),
    destino: () => this.titulo(),
  });

  /** A linha de situação da lista, também anunciada ao leitor de tela. */
  protected readonly andamento = computed(() => {
    if (this.lista.carregando()) return 'Carregando os reexames';
    if (this.reexames.vazia()) return 'Não há reexames nesta banca.';
    const total = this.lista.total();
    return total === null ? '' : `Total de reexames: ${total}`;
  });

  constructor() {
    effect(() => {
      if (this.acessoNegado()) untracked(() => this.devolverOFoco());
    });
  }

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }

  protected atualizar(): void {
    this.guardarOAcionado();
    this.reexames.atualizar();
  }

  protected paginaAnterior(): void {
    this.guardarOAcionado();
    this.lista.paginaAnterior();
  }

  protected proximaPagina(): void {
    this.guardarOAcionado();
    this.lista.proximaPagina();
  }

  protected trocarLimite(limite: number | null): void {
    if (limite === null) return;
    this.guardarOAcionado();
    this.lista.trocarLimite(limite);
  }

  private titulo(): HTMLElement {
    return this.host.nativeElement.querySelector('h2') as HTMLElement;
  }

  private guardarOAcionado(): void {
    const ativo = document.activeElement;
    this.acionado = this.host.nativeElement.contains(ativo) ? ativo : null;
  }

  private devolverOFoco(): void {
    if (this.acionado) focarOResultado(this.acionado, () => this.titulo(), this.injector);
    this.acionado = null;
  }
}
