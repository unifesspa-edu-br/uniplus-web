import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import {
  ESCOLHAS_PERDIDAS,
  avisoDeSaida,
  confirmacaoDeSaidaCom,
} from '../../comum-das-bancas/confirmacao-de-saida';
import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import type { CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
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
import { rotaDaVotacao } from '../rota-da-analise-documental';
import { AtosDaVotacao } from './atos-da-votacao';
import { EnviosDaVotacaoComponent } from './envios-da-votacao.component';
import { EscritosNaoEnviadosComponent } from './escritos-nao-enviados.component';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { ParecerDaVotacaoComponent } from './parecer-da-votacao.component';
import { PreenchimentoDoParecerFinal, podeRegistrarAgora } from './preenchimento-do-parecer-final';
import { PreenchimentoDoVoto } from './preenchimento-do-voto';
import { ResultadoDaVotacaoComponent } from './resultado-da-votacao.component';
import { SituacaoDaVotacaoComponent } from './situacao-da-votacao.component';
import { TrabalhoDaVotacaoComponent } from './trabalho-da-votacao.component';

@Component({
  selector: 'sel-cadastro-da-votacao-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    CadastroAbertoComponent,
    SituacaoDaVotacaoComponent,
    ResultadoDaVotacaoComponent,
    UltimaDevolucaoComponent,
    DevolverCadastroComponent,
    PreAnalisesDoConvocadoComponent,
    TrabalhoDaVotacaoComponent,
    ParecerDaVotacaoComponent,
    EscritosNaoEnviadosComponent,
    EnviosDaVotacaoComponent,
  ],
  providers: [
    LeituraDaVotacao,
    AtosDaVotacao,
    PreenchimentoDoVoto,
    PreenchimentoDoParecerFinal,
    DevolucaoDoCadastro,
    DevolucaoDaPreAnalise,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para votação">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto
      [local]="local()"
      [avaliacaoId]="avaliacaoId()"
      (retirado)="descartarOsDados()"
    >
      <sel-ultima-devolucao avisosDoCadastro />
      <sel-situacao-da-votacao avisosDoCadastro />
      <sel-envios-da-votacao avisosDoCadastro />
      <sel-parecer-da-votacao avisosDoCadastro />
      <sel-devolver-cadastro avisosDoCadastro (cadastroMudou)="relerVotacao()" />
      <sel-pre-analises-do-convocado avisosDoCadastro />
      <sel-escritos-nao-enviados avisosDoCadastro />
      <sel-resultado-da-votacao />
      <sel-trabalho-da-votacao />
      <sel-escritos-nao-enviados aposARetirada />
    </sel-cadastro-aberto>
  `,
})
export class CadastroDaVotacaoPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly votacao = inject(LeituraDaVotacao);
  private readonly preenchimento = inject(PreenchimentoDoVoto);
  private readonly parecer = inject(PreenchimentoDoParecerFinal);
  private readonly atos = inject(AtosDaVotacao);
  private readonly devolucao = inject(DevolucaoDoCadastro);
  private readonly devolucaoDaPreAnalise = inject(DevolucaoDaPreAnalise);
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaVotacao(this.local()));
  /** Terminado o acesso, os dados já saíram e não há o que perguntar ao sair. */
  private readonly semAcesso = linkedSignal({ source: this.parametros, computation: () => false });
  private readonly aviso = computed(() =>
    this.semAcesso() ? '' : avisoDeSaida(this.talvezRegistrados(), this.perdidos()),
  );
  readonly confirmarSaida = confirmacaoDeSaidaCom(this.aviso);

  constructor() {
    effect(() => {
      const pedido = { local: this.local(), avaliacaoId: this.avaliacaoId() };
      untracked(() => this.abrir(pedido));
    });
  }

  /** A devolução muda a votação junto com o cadastro. */
  protected relerVotacao(): void {
    this.votacao.reler();
  }

  /** O acesso ao cadastro terminou: fica só o que a pessoa escreveu, para copiar. */
  protected descartarOsDados(): void {
    this.semAcesso.set(true);
    this.preenchimento.descartarOsDados();
    this.parecer.descartarOsDados();
    this.atos.encerrarAcesso();
    this.votacao.descartar();
  }

  private talvezRegistrados(): readonly string[] {
    const daDevolucao = this.devolucao.envio.emAndamento() ? [DEVOLUCAO_TALVEZ_REGISTRADA] : [];
    const daPreAnalise = this.devolucaoDaPreAnalise.talvezRegistrada()
      ? [DEVOLUCAO_DA_PRE_ANALISE_TALVEZ_REGISTRADA]
      : [];
    return [...this.atos.talvezRegistrados(), ...daDevolucao, ...daPreAnalise];
  }

  /** O que está a caminho da API não se conta como perdido. */
  private perdidos(): readonly string[] {
    const perde =
      this.votoPorEnviar() ||
      this.parecerPorEnviar() ||
      this.devolucaoPorEnviar() ||
      this.devolucaoDaPreAnalise.temJustificativaPorEnviar();
    return perde ? [ESCOLHAS_PERDIDAS] : [];
  }

  private votoPorEnviar(): boolean {
    if (this.atos.voto.emAndamento()) return false;
    return this.preenchimento.observacaoNaoEnviada() !== '' || this.preenchimento.porEnviar();
  }

  private parecerPorEnviar(): boolean {
    if (this.atos.parecer.emAndamento()) return false;
    const enviavel = podeRegistrarAgora(this.votacao.votacao());
    return this.parecer.escrito().length > 0 || (this.parecer.temMudanca() && enviavel);
  }

  private devolucaoPorEnviar(): boolean {
    return !this.devolucao.envio.emAndamento() && this.devolucao.temJustificativaDigitada();
  }

  /** O que foi preenchido para um cadastro não passa para outro. */
  private abrir(pedido: CadastroAAbrir): void {
    this.preenchimento.descartar();
    this.parecer.descartar();
    this.atos.descartar();
    this.votacao.abrir(pedido);
  }
}
