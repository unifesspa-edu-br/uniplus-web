import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  Signal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { TITULO_SEM_RESPOSTA, type DesfechoDoComando } from '@uniplus/shared-core/http';
import {
  SituacaoDoCadastroCodigo,
  type ComandoSobreOCadastro,
  type ConclusaoDaPreAnaliseDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  mensagensDasRecusas,
  recusaVista,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
  soFaltouAResposta,
} from '@uniplus/shared-ui/components';

import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { chaveDoItem } from '../cadastro/pontos-do-cadastro';
import { providenciaDaRecusa } from '../cadastro/providencia-da-recusa';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { cadastroDoComando } from '../cadastro/cadastro-do-comando';
import { ConfirmarConclusaoDialogComponent } from './confirmar-conclusao-dialog.component';
import {
  deixaDeOferecer,
  motivosParaNaoConcluir,
  motivosParaNaoReabrir,
} from './impedimentos-da-pre-analise';
import {
  SEM_PROBLEMAS,
  corpoDaConclusao,
  problemasDaConclusao,
  resumoDaConclusao,
  temProblema,
} from './montagem-da-conclusao';
import { ParecerPreliminarEmPreparo } from './parecer-preliminar-em-preparo';
import { TABELA_DA_PRE_ANALISE } from './textos-das-recusas';

/** O que a tela acompanha de um envio, qualquer que seja o corpo dele. */
interface AndamentoDoEnvio {
  readonly enviando: Signal<boolean>;
  readonly semConfirmacao: Signal<unknown>;
}

const CONCLUIDA_COM_EXITO = 'Pré-análise concluída. Este cadastro deixou de contar no seu limite.';
const REABERTA_COM_EXITO = 'Pré-análise reaberta. O cadastro não conta de novo no seu limite.';

/** Concluir a pré-análise, com ou sem pedido de reenvio, e reabrir a concluída. */
@Component({
  selector: 'sel-conclusao-da-pre-analise',
  standalone: true,
  imports: [
    AlertComponent,
    ConfirmarConclusaoDialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conclusao-da-pre-analise.component.html',
})
export class ConclusaoDaPreAnaliseComponent {
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly parecer = inject(ParecerPreliminarEmPreparo).preenchimento;
  protected readonly atos = inject(AtosDaPreAnalise);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly idDoCorpo = 'sel-conclusao-da-pre-analise';
  protected readonly confirmando = signal(false);
  protected readonly preAnalise = computed(() => this.leitura.cadastro()?.preAnalise);
  protected readonly concluida = computed(
    () => this.leitura.cadastro()?.situacao === SituacaoDoCadastroCodigo.CONCLUIDA,
  );
  protected readonly comando = computed<AndamentoDoEnvio>(() =>
    this.concluida() ? this.atos.reabertura : this.atos.conclusao,
  );
  protected readonly problemas = computed(() => {
    const cadastro = this.leitura.cadastro();
    if (!cadastro || !this.atos.tentouConcluir() || this.concluida()) return SEM_PROBLEMAS;
    return problemasDaConclusao(cadastro, this.gravacao, this.parecer.temMudanca());
  });
  protected readonly temProblema = computed(() => temProblema(this.problemas()));
  protected readonly resumo = computed(() => {
    const cadastro = this.leitura.cadastro();
    return cadastro ? resumoDaConclusao(cadastro, this.gravacao) : null;
  });
  protected readonly motivos = computed(() => {
    const pre = this.preAnalise();
    if (!pre || this.comando().semConfirmacao() !== null) return [];
    return this.concluida() ? motivosParaNaoReabrir(pre) : motivosParaNaoConcluir(pre);
  });
  protected readonly oferecido = computed(() => {
    const pre = this.preAnalise();
    return !(this.concluida() && pre && deixaDeOferecer(pre.impedimentosDaReabertura ?? []));
  });
  /** O que a tela está fazendo antes de aceitar outro clique; vazio quando nada. */
  protected readonly andamento = computed(() => {
    if (this.comando().enviando()) return 'Enviando. Aguarde.';
    return this.atos.preparandoConclusao() ? 'Conferindo o cadastro. Aguarde.' : '';
  });
  protected readonly idDoMotivo = computed(() => {
    if (this.andamento()) return `${this.idDoCorpo}-enviando`;
    return this.motivos().length > 0 ? `${this.idDoCorpo}-motivos` : null;
  });
  protected readonly rotulo = computed(() => {
    if (this.comando().semConfirmacao() !== null) return 'Repetir envio';
    return this.concluida() ? 'Reabrir pré-análise' : 'Concluir pré-análise';
  });
  protected readonly recusa = computed(() => {
    const recusa = this.atos.conclusao.recusa() ?? this.atos.reabertura.recusa();
    return recusaVista(recusa, {}, TABELA_DA_PRE_ANALISE);
  });
  protected readonly tituloDaRecusa = computed(() => {
    if (soFaltouAResposta(this.recusa())) return TITULO_SEM_RESPOSTA;
    return this.atos.reabertura.recusa()
      ? 'Não foi possível reabrir a pré-análise'
      : 'Não foi possível concluir a pré-análise';
  });

  protected acionar(): void {
    if (this.idDoMotivo() !== null) return;
    if (this.concluida()) void this.reabrir();
    else if (this.atos.conclusao.semConfirmacao()) void this.concluir();
    else void this.prepararConclusao();
  }

  protected async concluir(): Promise<void> {
    const comando = this.atos.conclusao.semConfirmacao() ?? this.conclusaoMontada();
    if (!comando) {
      this.voltarAEditar();
      return;
    }
    this.atos.reabertura.descartar();
    const desfecho = await this.atos.conclusao.enviar(comando);
    if (desfecho !== null && !this.destroyRef.destroyed) this.encerrarConclusao(desfecho);
  }

  protected voltarAEditar(): void {
    this.atos.preparandoConclusao.set(false);
    this.gravacao.retomar();
  }

  /** A confirmação mostra o que o servidor tem agora, e não o que a tela leu antes. */
  private async prepararConclusao(): Promise<void> {
    this.atos.preparandoConclusao.set(true);
    await this.gravacao.suspender();
    const lido = await this.leitura.relerEEsperar();
    if (!lido || this.destroyRef.destroyed) {
      this.voltarAEditar();
      return;
    }
    this.atos.tentouConcluir.set(true);
    const impedida = this.concluida() || this.motivos().length > 0 || this.temProblema();
    this.confirmando.set(!impedida);
    if (!impedida) return;
    this.voltarAEditar();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private async reabrir(): Promise<void> {
    const comando = this.atos.reabertura.semConfirmacao() ?? this.reaberturaMontada();
    if (!comando) return;
    this.atos.conclusao.descartar();
    const desfecho = await this.atos.reabertura.enviar(comando);
    if (desfecho !== null && !this.destroyRef.destroyed) {
      this.encerrar(desfecho, REABERTA_COM_EXITO);
    }
  }

  private reaberturaMontada(): ComandoSobreOCadastro<Record<string, never>> | null {
    const cadastro = cadastroDoComando(this.leitura);
    return cadastro ? { ...cadastro, pedido: {} } : null;
  }

  private conclusaoMontada(): ComandoSobreOCadastro<ConclusaoDaPreAnaliseDto> | null {
    const doComando = cadastroDoComando(this.leitura);
    const cadastro = this.leitura.cadastro();
    if (!doComando || !cadastro) return null;
    return { ...doComando, pedido: corpoDaConclusao(cadastro, this.gravacao) };
  }

  /** Sem confirmação, a gravação continua suspensa: a conclusão pode ter sido registrada. */
  private encerrarConclusao(desfecho: DesfechoDoComando): void {
    if (desfecho === 'aceito') this.gravacao.confirmar();
    if (desfecho === 'recusado') this.pararOQueEntrouEmConflito();
    if (desfecho === 'sem-confirmacao') this.atos.preparandoConclusao.set(false);
    else this.voltarAEditar();
    const naoEntregues = this.nomesDosNaoEntregues();
    this.encerrar(desfecho, CONCLUIDA_COM_EXITO);
    if (desfecho === 'aceito') this.atos.naoEntregues.set(naoEntregues);
  }

  private nomesDosNaoEntregues(): readonly string[] {
    const { pontos } = this.gravacao.rotulos();
    const itens = this.atos.conclusao.resposta()?.pedidosNaoEntregues ?? [];
    return itens.map((item) => pontos[chaveDoItem(item)] ?? 'Item que já não está no cadastro');
  }

  private pararOQueEntrouEmConflito(): void {
    const problema = this.atos.conclusao.recusa()?.problema;
    if (!problema || providenciaDaRecusa(problema) !== 'reler') return;
    this.gravacao.pararTudo(mensagensDasRecusas(problema, TABELA_DA_PRE_ANALISE).join(' '));
  }

  private encerrar(desfecho: DesfechoDoComando, exito: string): void {
    if (desfecho === 'aceito') {
      this.atos.descartar();
      this.leitura.concluirAcao(exito);
    } else if (desfecho === 'recusado') this.reagirARecusa();
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private reagirARecusa(): void {
    const recusa = this.atos.conclusao.recusa() ?? this.atos.reabertura.recusa();
    const providencia = recusa?.problema ? providenciaDaRecusa(recusa.problema) : 'nenhuma';
    if (providencia === 'retirar') {
      const mensagens = this.recusa().gerais.map((causa) => causa.mensagem);
      this.leitura.retirar({ titulo: this.tituloDaRecusa(), mensagens });
      return;
    }
    if (providencia === 'reler') this.leitura.reler();
    else if (providencia === 'conferir') void this.leitura.conferirAcesso(this.tituloDaRecusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }
}
