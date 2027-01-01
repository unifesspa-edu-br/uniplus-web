import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { INSCRITO } from '../../acesso/textos-da-recusa';
import { rotaDoAcompanhamento } from '../acompanhamento/processo/aba-do-processo';
import { AcessoAAnalise } from './acesso-a-analise';
import { ListaDosCadastrosComponent } from './lista-dos-cadastros.component';
import { localDaRota } from './local-da-rota';
import { ReexamesDaBancaComponent } from './reexame/reexames-da-banca.component';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';

@Component({
  selector: 'sel-analise-documental-page',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    SpinnerComponent,
    ListaDosCadastrosComponent,
    ReexamesDaBancaComponent,
  ],
  providers: [AcessoAAnalise],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analise-documental.page.html',
})
export class AnaliseDocumentalPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly acesso = inject(AcessoAAnalise);
  protected readonly trabalho = inject(TRABALHO_DA_BANCA);
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;
  protected readonly textoDeInscrito = INSCRITO;
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly titulo = (): HTMLElement | null => this.host.nativeElement.querySelector('h1');

  constructor() {
    effect(() => {
      const local = this.local();
      untracked(() => this.abrir(local));
    });
    effect(() => {
      const situacao = this.acesso.situacao();
      if (situacao === 'sem-acesso' || situacao === 'inscrito') {
        untracked(() => this.recuperarFoco());
      }
    });
  }

  private abrir(local: LocalDaBancaDeAvaliacao): void {
    // Havendo uma banca em tela, o que era dela sai: o foco que estava ali vai para o título.
    if (this.acesso.banca()) this.recuperarFoco();
    this.acesso.iniciar(local);
  }

  /** O conteúdo é trocado: se o controle focado saiu com ele, o foco vai para o título. */
  private recuperarFoco(): void {
    afterNextRender(
      () => {
        if (document.activeElement === document.body) this.titulo()?.focus();
      },
      { injector: this.injector },
    );
  }
}
