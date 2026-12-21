import { ChangeDetectionStrategy, Component, ElementRef, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import type { CertameNaVitrineDto } from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  FilterBarComponent,
  FilterChipsComponent,
  IndicadorDaLeituraDirective,
  ListFooterComponent,
  PageHeaderComponent,
  SegmentedComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { CertameEmCardComponent } from './certame-em-card.component';
import { CertameEmLinhaComponent } from './certame-em-linha.component';
import { ComoFuncionaComponent } from './como-funciona.component';
import { DestaqueDoCertameComponent } from './destaque-do-certame.component';
import { ProcessoCompartilhadoComponent } from './processo-compartilhado';
import { PublicacoesDaVitrine } from './publicacoes-da-vitrine';
import { aberturaDoCertame } from './situacao-do-certame';
import { VisaoDosCertames, OPCOES_DE_VISAO } from './visao-dos-certames';
import { VitrineDeCertames } from './vitrine-de-certames';

/**
 * Vitrine pública de certames — a lista vem do módulo Seleção e as publicações e o "Ver edital" de
 * cada certame vêm da página pública dele na Portal API
 * (`GET /api/portal/certames/{identificador}`). A página compõe a vitrine, a visão (lista ou cards) e
 * as publicações; quem lê e pagina é `VitrineDeCertames`.
 */
@Component({
  selector: 'ptl-processos',
  standalone: true,
  imports: [
    RouterOutlet,
    ProcessoCompartilhadoComponent,
    CertameEmCardComponent,
    CertameEmLinhaComponent,
    ComoFuncionaComponent,
    DestaqueDoCertameComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    FilterBarComponent,
    FilterChipsComponent,
    IndicadorDaLeituraDirective,
    ListFooterComponent,
    PageHeaderComponent,
    SegmentedComponent,
    SpinnerComponent,
  ],
  providers: [VitrineDeCertames, VisaoDosCertames, PublicacoesDaVitrine],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './processos.css',
  templateUrl: './processos.html',
})
export class ProcessosComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly identificadorCompartilhado = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('publicacoes'))),
    { initialValue: this.route.snapshot.queryParamMap.get('publicacoes') },
  );
  private readonly relogio = inject(RELOGIO);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly vitrine = inject(VitrineDeCertames);
  protected readonly visao = inject(VisaoDosCertames);
  protected readonly publicacoes = inject(PublicacoesDaVitrine);
  protected readonly opcoesDeVisao = OPCOES_DE_VISAO;
  protected readonly leitura = acompanharLeitura({
    falha: this.vitrine.erro,
    pendente: this.vitrine.carregando,
    recarregar: () => this.vitrine.recarregar(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  protected removerCompartilhado(): void {
    if (!this.identificadorCompartilhado()) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { publicacoes: null },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl: true,
    });
  }

  protected limparFiltros(): void {
    if (!this.vitrine.temFiltrosAtivos()) return;
    this.vitrine.limparFiltros();
    this.removerCompartilhado();
  }

  protected mudarPagina(direcao: 'anterior' | 'proxima'): void {
    if (direcao === 'anterior') this.vitrine.paginaAnterior();
    else this.vitrine.proximaPagina();
    this.removerCompartilhado();
  }

  protected aberturaDe(certame: CertameNaVitrineDto): string | null {
    return aberturaDoCertame(certame, this.relogio());
  }
}
