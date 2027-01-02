import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import {
  ESCOLHAS_PERDIDAS,
  avisoDeSaida,
  confirmacaoDeSaidaCom,
} from '../../comum-das-bancas/confirmacao-de-saida';
import type { CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { localDaRota } from '../local-da-rota';
import { TRABALHO_DA_BANCA } from '../trabalho-da-banca';
import {
  DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA,
  DevolucaoDaPreAnalise,
} from './devolucao-da-pre-analise';
import type { PessoaDasPreAnalises } from './pessoa-das-pre-analises';
import { PreAnalisesDoConvocadoComponent } from './pre-analises-do-convocado.component';

/**
 * As pré-análises de um cadastro, em página própria: elas se devolvem com o envio dos documentos
 * aberto, quando o cadastro da análise ainda não abre.
 */
@Component({
  selector: 'sel-pre-analises-do-convocado-page',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent, PreAnalisesDoConvocadoComponent],
  providers: [DevolucaoDaPreAnalise],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Pré-análises da pessoa candidata">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <!-- Cada cadastro tem as suas: o que foi lido e escrito não passa para outro. -->
    @for (emTela of [cadastro()]; track emTela) {
      <sel-pre-analises-do-convocado
        [cadastro]="emTela"
        [pessoa]="pessoa()"
        [destinoDoFoco]="titulo"
      />
    }
  `,
})
export class PreAnalisesDoConvocadoPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly devolucao = inject(DevolucaoDaPreAnalise);
  /** Só a navegação feita pela lista traz a pessoa; ao recarregar a página ela não vem. */
  private readonly informada = inject(Router).currentNavigation()?.extras.info as
    | PessoaDasPreAnalises
    | undefined;
  protected readonly cadastro = computed<CadastroAAbrir>(() => ({
    local: localDaRota(this.parametros()),
    avaliacaoId: this.parametros().get('avaliacaoId') ?? '',
  }));
  protected readonly pessoa = computed(() =>
    this.informada?.avaliacaoId === this.cadastro().avaliacaoId ? this.informada.descricao : null,
  );
  protected readonly rotaDaLista = computed(() => this.trabalho.rota(this.cadastro().local));
  protected readonly titulo = (): HTMLElement | null => this.host.nativeElement.querySelector('h1');
  private readonly aviso = computed(() =>
    avisoDeSaida(
      this.devolucao.talvezRegistrada() ? [DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA] : [],
      this.devolucao.temJustificativaPorEnviar() ? [ESCOLHAS_PERDIDAS] : [],
    ),
  );
  readonly confirmarSaida = confirmacaoDeSaidaCom(this.aviso);
}
