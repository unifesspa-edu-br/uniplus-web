import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import { localDaRota } from '../local-da-rota';
import { rotaDaVotacao } from '../rota-da-analise-documental';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { ResultadoDaVotacaoComponent } from './resultado-da-votacao.component';
import { SituacaoDaVotacaoComponent } from './situacao-da-votacao.component';

@Component({
  selector: 'sel-cadastro-da-votacao-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    CadastroAbertoComponent,
    SituacaoDaVotacaoComponent,
    ResultadoDaVotacaoComponent,
  ],
  providers: [LeituraDaVotacao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para votação">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto [local]="local()" [avaliacaoId]="avaliacaoId()">
      <sel-situacao-da-votacao avisosDoCadastro />
      <sel-resultado-da-votacao />
    </sel-cadastro-aberto>
  `,
})
export class CadastroDaVotacaoPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly votacao = inject(LeituraDaVotacao);
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaVotacao(this.local()));

  constructor() {
    effect(() => {
      const pedido = { local: this.local(), avaliacaoId: this.avaliacaoId() };
      untracked(() => this.votacao.abrir(pedido));
    });
  }
}
