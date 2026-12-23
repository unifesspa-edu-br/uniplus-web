import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import { localDaRota } from '../local-da-rota';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { CadastroAbertoComponent } from './cadastro-aberto.component';

@Component({
  selector: 'sel-cadastro-da-banca-page',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent, CadastroAbertoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para análise">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto [local]="local()" [avaliacaoId]="avaliacaoId()" />
  `,
})
export class CadastroDaBancaPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaAnaliseDocumental(this.local()));
}
