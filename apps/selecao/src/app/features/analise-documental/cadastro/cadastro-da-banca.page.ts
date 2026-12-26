import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import { avisoDeSaida, confirmacaoDeSaidaCom } from '../../comum-das-bancas/confirmacao-de-saida';
import { SituacaoDoEnvioComponent } from '../../comum-das-bancas/situacao-do-envio.component';
import {
  DEVOLUCAO_TALVEZ_REGISTRADA,
  DevolucaoDoCadastro,
} from '../devolucao/devolucao-do-cadastro';
import { DevolverCadastroComponent } from '../devolucao/devolver-cadastro.component';
import { UltimaDevolucaoComponent } from '../devolucao/ultima-devolucao.component';
import { localDaRota } from '../local-da-rota';
import {
  EnvioDoParecer,
  MENSAGENS_DO_PARECER,
  PARECER_TALVEZ_REGISTRADO,
} from '../parecer/envio-do-parecer';
import { EstadoDoParecer } from '../parecer/estado-do-parecer';
import { PreenchimentoDoParecerComponent } from '../parecer/preenchimento-do-parecer.component';
import { RegistroDoParecerComponent } from '../parecer/registro-do-parecer.component';
import { TextoNaoRegistradoComponent } from '../parecer/texto-nao-registrado.component';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { CadastroAbertoComponent } from './cadastro-aberto.component';

const ESCOLHAS_PERDIDAS = 'As escolhas e os textos que você não enviou serão perdidos.';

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
    SituacaoDoEnvioComponent,
    TextoNaoRegistradoComponent,
  ],
  providers: [DevolucaoDoCadastro, EnvioDoParecer, EstadoDoParecer],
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
      (retirado)="descartarOsDados()"
    >
      <sel-ultima-devolucao avisosDoCadastro />
      <sel-situacao-do-envio
        avisosDoCadastro
        [situacao]="envio.situacao()"
        [mensagens]="mensagensDoParecer()"
        (consultar)="envio.consultarDeNovo()"
      />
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
  private readonly devolucao = inject(DevolucaoDoCadastro);
  protected readonly envio = inject(EnvioDoParecer).envio;
  protected readonly estado = inject(EstadoDoParecer);
  private readonly preenchimento = viewChild.required(PreenchimentoDoParecerComponent);
  private readonly registro = viewChild(RegistroDoParecerComponent);
  protected readonly mensagensDoParecer = computed(
    () => this.registro()?.mensagensDoEnvio() ?? MENSAGENS_DO_PARECER,
  );
  /** Terminado o acesso, os dados já saíram e não há o que perguntar ao sair. */
  private readonly semAcesso = linkedSignal({
    source: this.parametros,
    computation: () => false,
  });
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaAnaliseDocumental(this.local()));
  private readonly aviso = computed(() =>
    this.semAcesso() ? '' : avisoDeSaida(this.talvezRegistrados(), this.perdidos()),
  );
  readonly confirmarSaida = confirmacaoDeSaidaCom(this.aviso);

  protected descartarOsDados(): void {
    this.semAcesso.set(true);
    this.preenchimento().descartarOsDados();
  }

  private talvezRegistrados(): readonly string[] {
    return [
      ...(this.envio.emAndamento() ? [PARECER_TALVEZ_REGISTRADO] : []),
      ...(this.devolucao.envio.emAndamento() ? [DEVOLUCAO_TALVEZ_REGISTRADA] : []),
    ];
  }

  /** O que está a caminho da API não se conta como perdido. */
  private perdidos(): readonly string[] {
    const doParecer = !this.envio.emAndamento() && this.estado.temEscolhaPorEnviar();
    const daDevolucao =
      !this.devolucao.envio.emAndamento() && this.devolucao.temJustificativaDigitada();
    const perde = doParecer || daDevolucao;
    return perde ? [ESCOLHAS_PERDIDAS] : [];
  }
}
