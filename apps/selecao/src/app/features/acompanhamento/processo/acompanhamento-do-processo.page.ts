import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import { PERMISSOES_DOS_ATALHOS_DO_ACOMPANHAMENTO } from '../../../acesso/permissoes-das-telas';
import { TrilhaContextual } from '../../../trilha-contextual';
import { BancasDoProcessoComponent } from '../bancas/bancas-do-processo.component';
import { InscricoesDoProcessoComponent } from '../../inscricoes/inscricoes-do-processo.component';
import { IndicadoresDoProcessoComponent } from './indicadores-do-processo.component';
import { DistribuicoesDoProcessoComponent } from './distribuicoes-do-processo.component';
import { abaDoParametro, parametrosDaAba, type CodigoDaAba } from './aba-do-processo';
import { AcompanhamentoDoProcessoComponent } from './acompanhamento-do-processo.component';
import { atalhosDoAcompanhamento } from './atalhos-do-acompanhamento';
import {
  ConsultaDoAcompanhamento,
  type SituacaoDoAcompanhamento,
} from './consulta-do-acompanhamento';

const ROTA_DO_PAINEL = '/dashboard';

/**
 * Página contextual do acompanhamento: lê a rota, consulta o processo, decide os atalhos pelas
 * permissões, dá ao shell a trilha com o nome do processo e entrega o resto à apresentação, que não
 * conhece nenhum desses assuntos. A aba aberta fica na query string (`?aba=`), e a lista das
 * inscrições e as bancas só são criadas quando a aba respectiva é aberta.
 */
@Component({
  selector: 'sel-acompanhamento-do-processo-page',
  standalone: true,
  imports: [
    AcompanhamentoDoProcessoComponent,
    BancasDoProcessoComponent,
    InscricoesDoProcessoComponent,
    IndicadoresDoProcessoComponent,
    DistribuicoesDoProcessoComponent,
    RouterLink,
  ],
  providers: [ConsultaDoAcompanhamento],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A apresentação interna é quem organiza o leiaute; esta página não cria uma caixa a mais.
  styles: `
    :host {
      display: contents;
    }

    .sel-item {
      margin: var(--space-3) 0;
    }
  `,
  template: `
    <sel-acompanhamento-do-processo
      [situacao]="consulta.situacao()"
      [destinoDoPainel]="rotaDoPainel"
      [aba]="aba()"
      (abaChange)="trocarAba($event)"
      (tentarNovamente)="consulta.tentarNovamente()"
    >
      @for (atalho of atalhos(); track atalho.rotulo) {
        <a acoesDoProcesso class="btn btn--secondary" [routerLink]="atalho.destino">
          {{ atalho.rotulo }}
        </a>
      }
      @if (processoDosIndicadores(); as processo) {
        <sel-indicadores-do-processo conteudoDoAcompanhamento [processo]="processo" />
      }
      @if (processoDasDistribuicoes(); as processo) {
        <sel-distribuicoes-do-processo
          class="sel-item"
          conteudoDoAcompanhamento
          [processo]="processo"
        />
      }
      @if (processoDasInscricoes(); as processoId) {
        <sel-inscricoes-do-processo conteudoDasInscricoes [processoId]="processoId" />
      }
      @if (processoDasBancas(); as processo) {
        <sel-bancas-do-processo conteudoDasBancas [processo]="processo" />
      }
    </sel-acompanhamento-do-processo>
  `,
})
export class AcompanhamentoDoProcessoPage {
  protected readonly consulta = inject(ConsultaDoAcompanhamento);
  private readonly permissoes = inject(PermissoesService);
  private readonly trilha = inject(TrilhaContextual);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  protected readonly rotaDoPainel = ROTA_DO_PAINEL;

  protected readonly aba = toSignal(
    this.rota.queryParamMap.pipe(map((parametros) => abaDoParametro(parametros.get('aba')))),
    { initialValue: abaDoParametro(this.rota.snapshot.queryParamMap.get('aba')) },
  );

  /**
   * O processo cuja lista de inscrições está criada. Nasce quando a aba Inscrições é aberta com o
   * processo lido e continua ao passar por outra aba; uma nova situação (outro processo, nova
   * sessão, falha) a desfaz, e com ela linhas e cursores.
   */
  protected readonly processoDasInscricoes = linkedSignal<
    { readonly situacao: SituacaoDoAcompanhamento; readonly aba: CodigoDaAba },
    string | null
  >({
    source: () => ({ situacao: this.consulta.situacao(), aba: this.aba() }),
    computation: ({ situacao, aba }, anterior) => {
      if (situacao.estado !== 'lido') return null;
      if (aba === 'inscricoes') return situacao.processo.id;
      return anterior?.source.situacao === situacao ? anterior.value : null;
    },
  });

  /**
   * O processo cujas bancas estão na tela. Nasce quando a aba Bancas é aberta com o processo lido
   * e continua ao passar por outra aba, para não repetir as consultas; uma nova situação o desfaz.
   */
  protected readonly processoDasBancas = linkedSignal<
    { readonly situacao: SituacaoDoAcompanhamento; readonly aba: CodigoDaAba },
    ProcessoSeletivoDto | null
  >({
    source: () => ({ situacao: this.consulta.situacao(), aba: this.aba() }),
    computation: ({ situacao, aba }, anterior) => {
      if (situacao.estado !== 'lido') return null;
      if (aba === 'bancas') return situacao.processo;
      return anterior?.source.situacao === situacao ? anterior.value : null;
    },
  });

  protected readonly processoDosIndicadores = computed(() => {
    const situacao = this.consulta.situacao();
    return situacao.estado === 'lido'
      ? { id: situacao.processo.id, situacao: situacao.processo.situacao }
      : null;
  });

  protected readonly processoDasDistribuicoes = computed(() => {
    const situacao = this.consulta.situacao();
    return this.aba() === 'acompanhamento' && situacao.estado === 'lido'
      ? { id: situacao.processo.id, situacao: situacao.processo.situacao }
      : null;
  });

  protected readonly atalhos = computed(() => {
    const situacao = this.consulta.situacao();
    const pode =
      this.permissoes.estado() === 'carregada' &&
      this.permissoes.temAlguma(...PERMISSOES_DOS_ATALHOS_DO_ACOMPANHAMENTO);
    return situacao.estado === 'lido' ? atalhosDoAcompanhamento(situacao.processo, pode) : [];
  });

  /** Computed, para a trilha não ser regravada a cada novo objeto de situação com o mesmo nome. */
  private readonly nomeDoProcesso = computed(() => {
    const situacao = this.consulta.situacao();
    return situacao.estado === 'lido' ? situacao.processo.nome : null;
  });

  constructor() {
    effect(() =>
      this.trilha.definir(trilhaDoAcompanhamento(ROTA_DO_PAINEL, this.nomeDoProcesso())),
    );
    inject(DestroyRef).onDestroy(() => this.trilha.limpar());
    this.rota.paramMap
      .pipe(takeUntilDestroyed())
      .subscribe((parametros) => this.consulta.abrir(parametros.get('id') ?? ''));
  }

  protected trocarAba(aba: CodigoDaAba): void {
    if (aba === this.aba()) return;
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: parametrosDaAba(aba),
      queryParamsHandling: 'merge',
    });
  }
}

function trilhaDoAcompanhamento(destinoDoPainel: string, nome: string | null) {
  const painel = { label: 'Painel de processos', routerLink: destinoDoPainel };
  const acompanhamento = { label: 'Acompanhamento' };
  return nome === null ? [painel, acompanhamento] : [painel, { label: nome }, acompanhamento];
}
