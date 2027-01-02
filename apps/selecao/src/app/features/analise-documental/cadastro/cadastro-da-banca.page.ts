import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AnunciadorAoLeitorDeTela,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
} from '@uniplus/shared-ui/components';

import {
  ESCOLHAS_PERDIDAS,
  avisoDeSaida,
  confirmacaoDeSaidaCom,
} from '../../comum-das-bancas/confirmacao-de-saida';
import { SituacaoDoEnvioComponent } from '../../comum-das-bancas/situacao-do-envio.component';
import {
  DEVOLUCAO_TALVEZ_REGISTRADA,
  DevolucaoDoCadastro,
} from '../devolucao/devolucao-do-cadastro';
import { DevolverCadastroComponent } from '../devolucao/devolver-cadastro.component';
import { UltimaDevolucaoComponent } from '../devolucao/ultima-devolucao.component';
import {
  DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA,
  DevolucaoDaPreAnalise,
} from '../devolucao-da-pre-analise/devolucao-da-pre-analise';
import { PreAnalisesDoConvocadoComponent } from '../devolucao-da-pre-analise/pre-analises-do-convocado.component';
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

@Component({
  selector: 'sel-cadastro-da-banca-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    RegiaoDeAvisoComponent,
    CadastroAbertoComponent,
    DevolverCadastroComponent,
    PreAnalisesDoConvocadoComponent,
    UltimaDevolucaoComponent,
    PreenchimentoDoParecerComponent,
    RegistroDoParecerComponent,
    SituacaoDoEnvioComponent,
    TextoNaoRegistradoComponent,
  ],
  providers: [DevolucaoDaPreAnalise, DevolucaoDoCadastro, EnvioDoParecer, EstadoDoParecer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para análise">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <ui-regiao-de-aviso [aviso]="anunciador.aviso()" />
    <sel-cadastro-aberto
      [local]="local()"
      [avaliacaoId]="avaliacaoId()"
      [permiteAtualizar]="true"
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
      <sel-pre-analises-do-convocado avisosDoCadastro />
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
  private readonly devolucaoDaPreAnalise = inject(DevolucaoDaPreAnalise);
  protected readonly envio = inject(EnvioDoParecer).envio;
  protected readonly estado = inject(EstadoDoParecer);
  private readonly preenchimento = viewChild.required(PreenchimentoDoParecerComponent);
  /** Fica fora do cadastro aberto: a região criada junto com o texto pode não ser lida. */
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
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

  constructor() {
    effect(() => {
      const motivos = this.preenchimento().motivosAnunciados();
      untracked(() => this.anunciador.dizer(motivos));
    });
  }

  protected descartarOsDados(): void {
    this.semAcesso.set(true);
    this.preenchimento().descartarOsDados();
  }

  private talvezRegistrados(): readonly string[] {
    return [
      ...(this.envio.emAndamento() ? [PARECER_TALVEZ_REGISTRADO] : []),
      ...(this.devolucao.envio.emAndamento() ? [DEVOLUCAO_TALVEZ_REGISTRADA] : []),
      ...(this.devolucaoDaPreAnalise.talvezRegistrada()
        ? [DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA]
        : []),
    ];
  }

  /** O que está a caminho da API não se conta como perdido. */
  private perdidos(): readonly string[] {
    const doParecer = !this.envio.emAndamento() && this.estado.temEscolhaPorEnviar();
    const daDevolucao =
      !this.devolucao.envio.emAndamento() && this.devolucao.temJustificativaDigitada();
    const perde =
      doParecer || daDevolucao || this.devolucaoDaPreAnalise.temJustificativaPorEnviar();
    return perde ? [ESCOLHAS_PERDIDAS] : [];
  }
}
