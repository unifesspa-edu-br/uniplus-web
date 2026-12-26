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

import { avisoDeSaida, confirmacaoDeSaidaCom } from '../../comum-das-bancas/confirmacao-de-saida';
import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import type { CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import {
  DEVOLUCAO_TALVEZ_REGISTRADA,
  DevolucaoDoCadastro,
} from '../devolucao/devolucao-do-cadastro';
import { DevolverCadastroComponent } from '../devolucao/devolver-cadastro.component';
import { UltimaDevolucaoComponent } from '../devolucao/ultima-devolucao.component';
import { localDaRota } from '../local-da-rota';
import { rotaDaVotacao } from '../rota-da-analise-documental';
import { AtosDaVotacao } from './atos-da-votacao';
import { EscritosNaoEnviadosComponent } from './escritos-nao-enviados.component';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { ParecerDaVotacaoComponent } from './parecer-da-votacao.component';
import { PreenchimentoDoParecerFinal, podeRegistrarAgora } from './preenchimento-do-parecer-final';
import { PreenchimentoDoVoto } from './preenchimento-do-voto';
import { ResultadoDaVotacaoComponent } from './resultado-da-votacao.component';
import { SituacaoDaVotacaoComponent } from './situacao-da-votacao.component';
import { TrabalhoDaVotacaoComponent } from './trabalho-da-votacao.component';

export const AVISO_DE_SAIDA_DA_VOTACAO =
  'Há um voto, um parecer ou uma devolução preenchidos e não enviados, ou um envio sem confirmação. Se sair agora, o que não foi enviado se perde.';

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
    TrabalhoDaVotacaoComponent,
    ParecerDaVotacaoComponent,
    EscritosNaoEnviadosComponent,
  ],
  providers: [
    LeituraDaVotacao,
    AtosDaVotacao,
    PreenchimentoDoVoto,
    PreenchimentoDoParecerFinal,
    DevolucaoDoCadastro,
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
      <sel-parecer-da-votacao avisosDoCadastro />
      <sel-devolver-cadastro avisosDoCadastro (cadastroMudou)="relerVotacao()" />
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
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaVotacao(this.local()));
  private readonly semAcesso = linkedSignal({ source: this.parametros, computation: () => false });
  /** O que se perde ao sair: o que ainda se pode enviar, o texto escrito e o envio sem desfecho. */
  private readonly semRegistro = computed(
    () => this.votacaoPorEnviar() || this.devolucaoPorEnviar() || this.envioSemDesfecho(),
  );
  private readonly votacaoPorEnviar = computed(
    () => this.votoPorEnviar() || this.parecerPorEnviar(),
  );
  private readonly devolucaoPorEnviar = computed(
    () => !this.devolucao.envio.emAndamento() && this.devolucao.temJustificativaDigitada(),
  );
  private readonly votoPorEnviar = computed(
    () => this.preenchimento.observacaoNaoEnviada() !== '' || this.preenchimento.porEnviar(),
  );
  private readonly parecerPorEnviar = computed(
    () =>
      this.parecer.escrito().length > 0 ||
      (this.parecer.temMudanca() && podeRegistrarAgora(this.votacao.votacao())),
  );
  /** Em curso ou sem confirmação: sair perderia o desfecho e a chave da repetição. */
  private readonly envioSemDesfecho = computed(() =>
    [this.atos.voto, this.atos.encerramento, this.atos.parecer].some(
      (envio) => envio.enviando() || envio.semConfirmacao() !== null,
    ),
  );
  private readonly aviso = computed(() => {
    const devolvendo = !this.semAcesso() && this.devolucao.envio.emAndamento();
    if (devolvendo) return this.avisoDaDevolucaoEmAndamento();
    return this.semRegistro() ? AVISO_DE_SAIDA_DA_VOTACAO : '';
  });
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
    this.atos.descartarOsDados();
    this.votacao.descartar();
  }

  private avisoDaDevolucaoEmAndamento(): string {
    const outros = this.votacaoPorEnviar() || this.envioSemDesfecho();
    const perdidos = outros ? ['O que não foi enviado se perde.'] : [];
    return avisoDeSaida([DEVOLUCAO_TALVEZ_REGISTRADA], perdidos);
  }

  /** O que foi preenchido para um cadastro não passa para outro. */
  private abrir(pedido: CadastroAAbrir): void {
    this.preenchimento.descartar();
    this.parecer.descartar();
    this.atos.descartar();
    this.votacao.abrir(pedido);
  }
}
