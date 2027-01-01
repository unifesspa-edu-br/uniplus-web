import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { rotaDoAcompanhamento } from '../acompanhamento/processo/aba-do-processo';
import { AtoDoParecer } from './ato-do-parecer';
import type { EstadoDaPaginaDoParecer } from './estado-da-pagina-do-parecer';
import { TEXTO_DO_RESULTADO_JA_PUBLICADO } from './recusas-do-ato';

/**
 * A parte da tela que não depende do ato: cabeçalho, verificação do acesso, avisos da lista e
 * paginação. A tela do ato projeta os próprios avisos, filtros, ações e tabela.
 */
@Component({
  selector: 'sel-pagina-do-parecer',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    AlertComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    PageHeaderComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-do-parecer.component.html',
  // Sem caixa própria, o conteúdo fica disposto pela tela que hospeda a página.
  styles: ':host { display: contents; }',
})
export class PaginaDoParecerComponent {
  readonly estado = input.required<EstadoDaPaginaDoParecer>();
  readonly processoId = input.required<string | null>();
  readonly registro = input.required<string | null>();
  readonly idDoEstado = input.required<string>();
  /** A última conclusão anunciada a quem usa leitor de tela. */
  readonly anuncio = model.required<string>();
  private readonly anuncioPendente = signal<string | null>(null);
  protected readonly avisos = contentChild.required<TemplateRef<unknown>>('avisos');
  protected readonly filtros = contentChild.required<TemplateRef<unknown>>('filtros');
  protected readonly acoes = contentChild.required<TemplateRef<unknown>>('acoes');
  protected readonly tabela = contentChild.required<TemplateRef<unknown>>('tabela');
  private readonly ato: AtoDoParecer = inject(AtoDoParecer);
  protected readonly textos = this.ato.textos.pagina;
  protected readonly textoDoResultadoPublicado = TEXTO_DO_RESULTADO_JA_PUBLICADO;
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly notificacao = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly motivo = inject(MotivoDoAcessoNegadoService);
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.estado().lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: computed(() => this.estado().lista.carregando()),
    recarregar: () => this.estado().reler(),
    registro: this.registro,
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  constructor() {
    effect(() => {
      if (this.estado().acesso() === 'negado') untracked(() => this.negarAcesso());
    });
    effect(() => this.acompanharAnuncio());
  }

  private acompanharAnuncio(): void {
    if (this.estado().lista.carregando()) {
      untracked(() => this.anuncio.set(''));
      return;
    }
    const pendente = this.anuncioPendente();
    if (pendente === null) return;
    untracked(() => {
      this.anuncioPendente.set(null);
      this.anuncio.set(pendente);
    });
  }

  private negarAcesso(): void {
    this.motivo.registrar(this.textos.acessoNegado);
    void this.router.navigateByUrl(this.router.createUrlTree(['/acesso-negado']));
  }

  /** Relê a lista, anuncia o que foi feito e devolve o foco ao título. */
  concluir(mensagem: string): void {
    this.anuncioPendente.set(mensagem);
    this.estado().reler();
    this.notificacao.success(mensagem);
    this.focarOTitulo();
  }

  focarOTitulo(): void {
    this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus();
  }

  atualizarAposMudanca(): void {
    const mensagem =
      'A configuração ou a sua designação mudou. A lista foi atualizada; confira antes de repetir.';
    this.anuncioPendente.set(mensagem);
    this.estado().atualizar();
    this.notificacao.warning(mensagem);
  }
}
