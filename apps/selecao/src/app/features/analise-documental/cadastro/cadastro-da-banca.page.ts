import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import { avisarAoFecharAJanelaEnquanto } from '../../processo-seletivo/wizard/shared/aviso-ao-fechar-a-janela';
import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';

import { DevolucaoDoCadastro } from '../devolucao/devolucao-do-cadastro';
import { DevolverCadastroComponent } from '../devolucao/devolver-cadastro.component';
import { UltimaDevolucaoComponent } from '../devolucao/ultima-devolucao.component';
import { localDaRota } from '../local-da-rota';
import { EstadoDoParecer } from '../parecer/estado-do-parecer';
import { PreenchimentoDoParecerComponent } from '../parecer/preenchimento-do-parecer.component';
import { RegistroDoParecerComponent } from '../parecer/registro-do-parecer.component';
import { TextoNaoRegistradoComponent } from '../parecer/texto-nao-registrado.component';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { CadastroAbertoComponent } from './cadastro-aberto.component';

const AVISO_DE_SAIDA =
  'O que você digitou ainda não foi enviado e não fica guardado. Sair mesmo assim?';

@Component({
  selector: 'sel-cadastro-da-banca-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    CadastroAbertoComponent,
    DevolverCadastroComponent,
    UltimaDevolucaoComponent,
    PreenchimentoDoParecerComponent,
    RegistroDoParecerComponent,
    TextoNaoRegistradoComponent,
  ],
  providers: [DevolucaoDoCadastro, EstadoDoParecer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para análise">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto
      [local]="local()"
      [avaliacaoId]="avaliacaoId()"
      [documentosNaAcao]="preenchimento.preenche()"
      (retirado)="preenchimento.descartarOsDados()"
    >
      <sel-ultima-devolucao avisosDoCadastro />
      <sel-registro-do-parecer avisosDoCadastro />
      <sel-devolver-cadastro avisosDoCadastro />
      <sel-preenchimento-do-parecer #preenchimento />
      <sel-texto-nao-registrado
        aposARetirada
        [textos]="estado.textos()"
        [textoDoAceite]="estado.textoDoAceite()"
        [semDesfecho]="estado.semDesfecho()"
      />
    </sel-cadastro-aberto>
  `,
})
export class CadastroDaBancaPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly confirmacao = inject(ConfirmacaoDeSaida);
  private readonly devolucao = inject(DevolucaoDoCadastro);
  protected readonly estado = inject(EstadoDoParecer);
  /** O que se perde ao sair: o parecer ou a justificativa da devolução ainda não enviados. */
  private readonly temDigitadoPorEnviar = computed(
    () => this.estado.temDigitadoPorEnviar() || this.devolucao.temJustificativaDigitada(),
  );
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaAnaliseDocumental(this.local()));

  constructor() {
    avisarAoFecharAJanelaEnquanto(this.temDigitadoPorEnviar);
  }

  /** Pergunta antes de sair só quando há algo digitado a perder. */
  confirmarSaida(): boolean {
    return !this.temDigitadoPorEnviar() || this.confirmacao.confirmar(AVISO_DE_SAIDA);
  }
}
