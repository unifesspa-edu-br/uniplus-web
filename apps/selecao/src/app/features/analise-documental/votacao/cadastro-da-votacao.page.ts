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

import { avisarAoFecharAJanelaEnquanto } from '../../processo-seletivo/wizard/shared/aviso-ao-fechar-a-janela';
import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import type { CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { localDaRota } from '../local-da-rota';
import { rotaDaVotacao } from '../rota-da-analise-documental';
import { AtosDaVotacao } from './atos-da-votacao';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoVoto, podeVotarAgora } from './preenchimento-do-voto';
import { ResultadoDaVotacaoComponent } from './resultado-da-votacao.component';
import { SituacaoDaVotacaoComponent } from './situacao-da-votacao.component';
import { TrabalhoDaVotacaoComponent } from './trabalho-da-votacao.component';
import { VotoNaoEnviadoComponent } from './voto-nao-enviado.component';

export const AVISO_DE_SAIDA_DA_VOTACAO =
  'Há um voto preenchido e não enviado, ou um envio sem confirmação. Se sair agora, o que não foi enviado se perde.';

@Component({
  selector: 'sel-cadastro-da-votacao-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    CadastroAbertoComponent,
    SituacaoDaVotacaoComponent,
    ResultadoDaVotacaoComponent,
    TrabalhoDaVotacaoComponent,
    VotoNaoEnviadoComponent,
  ],
  providers: [LeituraDaVotacao, AtosDaVotacao, PreenchimentoDoVoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para votação">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto [local]="local()" [avaliacaoId]="avaliacaoId()">
      <sel-situacao-da-votacao avisosDoCadastro />
      <sel-voto-nao-enviado avisosDoCadastro />
      <sel-resultado-da-votacao />
      <sel-trabalho-da-votacao />
      <sel-voto-nao-enviado aposARetirada />
    </sel-cadastro-aberto>
  `,
})
export class CadastroDaVotacaoPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly votacao = inject(LeituraDaVotacao);
  private readonly preenchimento = inject(PreenchimentoDoVoto);
  private readonly atos = inject(AtosDaVotacao);
  private readonly confirmacao = inject(ConfirmacaoDeSaida);
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaVotacao(this.local()));
  /** O que se perde ao sair: o voto que ainda se pode enviar, o texto escrito e o envio incerto. */
  private readonly semRegistro = computed(
    () =>
      (this.preenchimento.temMudanca() && podeVotarAgora(this.votacao.votacao())) ||
      this.preenchimento.observacaoNaoEnviada() !== '' ||
      this.atos.voto.semConfirmacao() !== null ||
      this.atos.encerramento.semConfirmacao() !== null,
  );

  constructor() {
    avisarAoFecharAJanelaEnquanto(this.semRegistro);
    effect(() => {
      const pedido = { local: this.local(), avaliacaoId: this.avaliacaoId() };
      untracked(() => this.abrir(pedido));
    });
  }

  confirmarSaida(): boolean {
    return !this.semRegistro() || this.confirmacao.confirmar(AVISO_DE_SAIDA_DA_VOTACAO);
  }

  /** O que foi preenchido para um cadastro não passa para outro. */
  private abrir(pedido: CadastroAAbrir): void {
    this.preenchimento.descartar();
    this.atos.descartar();
    this.votacao.abrir(pedido);
  }
}
