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
import { GravacaoDasMarcacoes } from '../cadastro/gravacao-das-marcacoes';
import { localDaRota } from '../local-da-rota';
import { rotaDaPreAnalise } from '../rota-da-analise-documental';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';
import { SituacaoDaPreAnaliseComponent } from './situacao-da-pre-analise.component';
import { TextoDoPedidoNaoEnviadoComponent } from './texto-do-pedido-nao-enviado.component';
import { TrabalhoDaPreAnaliseComponent } from './trabalho-da-pre-analise.component';

export const AVISO_DE_SAIDA_DA_PRE_ANALISE =
  'Há marcações não gravadas, um pedido de reenvio não registrado ou uma conclusão sem confirmação. Se sair agora, o que não foi registrado se perde.';

@Component({
  selector: 'sel-cadastro-da-pre-analise-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    CadastroAbertoComponent,
    SituacaoDaPreAnaliseComponent,
    TextoDoPedidoNaoEnviadoComponent,
    TrabalhoDaPreAnaliseComponent,
  ],
  providers: [AtosDaPreAnalise, GravacaoDasMarcacoes, PedidoDeReenvioEmPreparo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para pré-análise">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto
      [local]="local()"
      [avaliacaoId]="avaliacaoId()"
      [dadosNaAcao]="true"
      [documentosNaAcao]="true"
    >
      <sel-situacao-da-pre-analise avisosDoCadastro />
      <sel-trabalho-da-pre-analise />
      <sel-texto-do-pedido-nao-enviado aposARetirada />
    </sel-cadastro-aberto>
  `,
})
export class CadastroDaPreAnalisePage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly confirmacao = inject(ConfirmacaoDeSaida);
  private readonly gravacao = inject(GravacaoDasMarcacoes);
  private readonly preparo = inject(PedidoDeReenvioEmPreparo);
  private readonly atos = inject(AtosDaPreAnalise);
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaPreAnalise(this.local()));
  private readonly semRegistro = computed(
    () => this.preparo.textoNaoRegistrado() !== '' || this.atos.conclusao.semConfirmacao() !== null,
  );

  constructor() {
    avisarAoFecharAJanelaEnquanto(this.semRegistro);
    effect(() => {
      this.avaliacaoId();
      untracked(() => this.recomecar());
    });
  }

  confirmarSaida(): boolean {
    const haOQuePerder = this.gravacao.pendente() || this.semRegistro();
    return !haOQuePerder || this.confirmacao.confirmar(AVISO_DE_SAIDA_DA_PRE_ANALISE);
  }

  /** O que foi escrito para um cadastro não passa para outro. */
  private recomecar(): void {
    this.preparo.descartar();
    this.atos.descartar();
  }
}
