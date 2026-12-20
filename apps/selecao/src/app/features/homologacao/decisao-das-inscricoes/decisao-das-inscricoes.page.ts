import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { rotaDoAcompanhamento } from '../../acompanhamento/processo/aba-do-processo';
import { DeferirDialogComponent } from './deferir-dialog.component';
import { DeferirEmConjuntoDialogComponent } from './deferir-em-conjunto-dialog.component';
import { EstadoDaDecisao } from './estado-da-decisao';
import { EnviosDaDecisao } from './envios-da-decisao';
import { DeferimentoEmConjunto, type EscopoDoDeferimento } from './deferimento-em-conjunto';
import { FaixaDeDeferimentoComponent } from './faixa-de-deferimento.component';
import { FiltrosDasDecisoesComponent } from './filtros-das-decisoes.component';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import type { InscricaoADecidir } from './inscricao-a-decidir';
import { TabelaDasDecisoesComponent } from './tabela-das-decisoes.component';

@Component({
  selector: 'sel-decisao-das-inscricoes-page',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    PageHeaderComponent,
    SpinnerComponent,
    DeferirDialogComponent,
    IndeferirDialogComponent,
    DeferirEmConjuntoDialogComponent,
    FaixaDeDeferimentoComponent,
    FiltrosDasDecisoesComponent,
    TabelaDasDecisoesComponent,
  ],
  providers: [EstadoDaDecisao, EnviosDaDecisao, DeferimentoEmConjunto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decisao-das-inscricoes.page.html',
  styleUrl: './decisao-das-inscricoes.page.css',
})
export class DecisaoDasInscricoesPage {
  protected readonly idDoEstado = 'estado-da-lista-de-decisoes';
  private readonly rota = inject(ActivatedRoute);
  private readonly parametros = toSignal(this.rota.paramMap, {
    requireSync: true,
  });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly notificacao = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly motivo = inject(MotivoDoAcessoNegadoService);
  private readonly envios = inject(EnviosDaDecisao);
  private readonly conjunto = inject(DeferimentoEmConjunto);
  protected readonly estado = inject(EstadoDaDecisao);
  protected readonly local = computed(() => {
    const p = this.parametros();
    const processoId = p.get('id');
    const faseId = p.get('faseId');
    const bancaId = p.get('bancaId');
    return processoId && faseId && bancaId ? { processoId, faseId, bancaId } : null;
  });
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly inscricao = signal<InscricaoADecidir | null>(null);
  protected readonly deferirAberto = signal(false);
  protected readonly indeferirAberto = signal(false);
  protected readonly conjuntoAberto = signal(false);
  protected readonly escopo = signal<EscopoDoDeferimento | null>(null);
  protected readonly descricao = signal('');
  protected readonly quantidade = signal(0);
  protected readonly resultado = signal('');
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.estado.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.estado.lista.carregando,
    recarregar: () => this.estado.reler(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  constructor() {
    effect(() => {
      const local = this.local();
      untracked(() => {
        this.limparDialogos();
        if (local) this.estado.iniciar(local);
      });
    });
    effect(() => {
      if (this.estado.acesso() === 'negado') untracked(() => this.negarAcesso());
    });
  }

  private limparDialogos(): void {
    this.envios.descartar();
    this.conjunto.descartar();
    this.deferirAberto.set(false);
    this.indeferirAberto.set(false);
    this.conjuntoAberto.set(false);
    this.inscricao.set(null);
    this.escopo.set(null);
    this.descricao.set('');
    this.quantidade.set(0);
    this.resultado.set('');
  }

  private negarAcesso(): void {
    this.motivo.registrar('Você não tem acesso à decisão desta banca.');
    void this.router.navigateByUrl(this.router.createUrlTree(['/acesso-negado']));
  }

  protected abrirIndividual(inscricao: InscricaoADecidir, deferir: boolean): void {
    this.inscricao.set(inscricao);
    if (deferir) this.deferirAberto.set(true);
    else this.indeferirAberto.set(true);
  }

  protected abrirConjunto(pagina: boolean): void {
    const quantidade = pagina
      ? this.estado.quantidadeParaDeferirNaPagina()
      : (this.estado.total() ?? 0);
    this.escopo.set(pagina ? this.estado.escopoDaPagina() : this.estado.escopoDoFiltro());
    this.quantidade.set(quantidade);
    this.descricao.set(
      pagina
        ? 'desta página que a apuração sugere deferir'
        : 'que a apuração sugere deferir neste filtro',
    );
    this.conjuntoAberto.set(true);
  }

  protected concluido(quantidade?: number): void {
    const mensagem =
      quantidade === undefined
        ? 'Parecer registrado.'
        : `${quantidade} ${quantidade === 1 ? 'inscrição deferida' : 'inscrições deferidas'}.`;
    this.estado.reler();
    this.resultado.set(mensagem);
    this.notificacao.success(mensagem);
    this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus();
  }

  protected atualizarConfiguracao(): void {
    this.estado.atualizar();
    this.resultado.set(
      'A configuração ou a sua designação mudou. A lista foi atualizada; confira antes de repetir.',
    );
    this.notificacao.warning(this.resultado());
  }
}
