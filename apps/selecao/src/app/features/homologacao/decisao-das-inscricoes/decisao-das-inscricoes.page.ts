import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { AcessoPelaBanca } from '../../parecer-da-banca/acesso-pela-banca';
import { PaginaDoParecerComponent } from '../../parecer-da-banca/pagina-do-parecer.component';
import {
  ParecerEmConjunto,
  type EscopoDoParecer,
} from '../../parecer-da-banca/parecer-em-conjunto';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';
import { DeferirDialogComponent } from './deferir-dialog.component';
import { EstadoDaDecisao } from './estado-da-decisao';
import { EnviosDaDecisao } from './envios-da-decisao';
import { FaixaDeDeferimentoComponent } from './faixa-de-deferimento.component';
import { FiltrosDasDecisoesComponent } from './filtros-das-decisoes.component';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import type { InscricaoADecidir } from './inscricao-a-decidir';
import { TabelaDasDecisoesComponent } from './tabela-das-decisoes.component';

@Component({
  selector: 'sel-decisao-das-inscricoes-page',
  standalone: true,
  imports: [
    AlertComponent,
    PaginaDoParecerComponent,
    DeferirDialogComponent,
    IndeferirDialogComponent,
    ParecerEmConjuntoDialogComponent,
    FaixaDeDeferimentoComponent,
    FiltrosDasDecisoesComponent,
    TabelaDasDecisoesComponent,
  ],
  providers: [
    ATO_DA_HOMOLOGACAO,
    AcessoPelaBanca,
    EstadoDaDecisao,
    EnviosDaDecisao,
    ParecerEmConjunto,
  ],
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
  private readonly envios = inject(EnviosDaDecisao);
  private readonly conjunto = inject(ParecerEmConjunto);
  private readonly pagina = viewChild.required(PaginaDoParecerComponent);
  protected readonly estado = inject(EstadoDaDecisao);
  protected readonly local = computed(() => {
    const p = this.parametros();
    const processoId = p.get('id');
    const faseId = p.get('faseId');
    const bancaId = p.get('bancaId');
    return processoId && faseId && bancaId ? { processoId, faseId, bancaId } : null;
  });
  protected readonly registro = computed(() => {
    const local = this.local();
    return local ? `${local.processoId}|${local.faseId}|${local.bancaId}` : null;
  });
  protected readonly inscricao = signal<InscricaoADecidir | null>(null);
  protected readonly deferirAberto = signal(false);
  protected readonly indeferirAberto = signal(false);
  protected readonly conjuntoAberto = signal(false);
  protected readonly escopo = signal<EscopoDoParecer | null>(null);
  protected readonly descricao = signal('');
  protected readonly quantidade = signal(0);
  protected readonly resultado = signal('');

  constructor() {
    effect(() => {
      const local = this.local();
      untracked(() => {
        this.limparDialogos();
        if (local) this.estado.iniciar(local);
      });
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
    this.pagina().concluir(mensagem);
  }

  protected atualizarConfiguracao(): void {
    this.pagina().atualizarAposMudanca();
  }
}
