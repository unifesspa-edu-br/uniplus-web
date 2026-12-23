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
import {
  SituacaoDoCadastroCodigo,
  type ComandoDaPreAnalise,
  type ConclusaoDaPreAnaliseDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { recusaVista } from '../../../envio-de-comando/causas-da-recusa';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { GravacaoDasMarcacoes } from '../cadastro/gravacao-das-marcacoes';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { providenciaDaRecusa } from '../cadastro/providencia-da-recusa';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { cadastroDoComando, type DesfechoDoComando } from './comando-sobre-o-cadastro';
import {
  deixaDeOferecer,
  motivosParaNaoConcluir,
  motivosParaNaoReabrir,
} from './impedimentos-da-pre-analise';
import { faltaParaConcluir } from './regras-provisorias-da-pre-analise';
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
    ConfirmDialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conclusao-da-pre-analise.component.html',
})
export class ConclusaoDaPreAnaliseComponent {
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly gravacao = inject(GravacaoDasMarcacoes);
  private readonly atos = inject(AtosDaPreAnalise);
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
  protected readonly faltam = computed(() => {
    if (!this.atos.tentouConcluir() || this.concluida()) return [];
    const itens = this.leitura.cadastro()?.itensDeConferencia ?? [];
    return faltaParaConcluir(itens, this.gravacao.respostasEmTela());
  });
  protected readonly motivos = computed(() => {
    const pre = this.preAnalise();
    if (!pre || this.comando().semConfirmacao() !== null) return [];
    return this.concluida() ? motivosParaNaoReabrir(pre) : motivosParaNaoConcluir(pre);
  });
  protected readonly oferecido = computed(() => {
    const pre = this.preAnalise();
    return !(this.concluida() && pre && deixaDeOferecer(pre.impedimentosDaReabertura));
  });
  protected readonly idDoMotivo = computed(() => {
    if (this.comando().enviando()) return `${this.idDoCorpo}-enviando`;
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
  protected readonly tituloDaRecusa = computed(() =>
    this.atos.reabertura.recusa()
      ? 'Não foi possível reabrir a pré-análise'
      : 'Não foi possível concluir a pré-análise',
  );

  protected acionar(): void {
    if (this.idDoMotivo() !== null) return;
    if (this.concluida()) void this.reabrir();
    else if (this.atos.conclusao.semConfirmacao()) void this.concluir();
    else this.pedirConfirmacao();
  }

  protected async concluir(): Promise<void> {
    await this.gravacao.suspender();
    const comando = this.atos.conclusao.semConfirmacao() ?? this.conclusaoMontada();
    if (!comando) {
      this.gravacao.retomar();
      return;
    }
    this.atos.reabertura.descartar();
    const desfecho = await this.atos.conclusao.enviar(comando);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') this.gravacao.confirmar();
    this.encerrar(desfecho, CONCLUIDA_COM_EXITO);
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

  private pedirConfirmacao(): void {
    this.atos.tentouConcluir.set(true);
    if (this.faltam().length > 0) levarOFocoARecusa(this.injector, this.idDoCorpo);
    else this.confirmando.set(true);
  }

  private reaberturaMontada(): ComandoDaPreAnalise<Record<string, never>> | null {
    const cadastro = cadastroDoComando(this.leitura);
    return cadastro ? { ...cadastro, pedido: {} } : null;
  }

  private conclusaoMontada(): ComandoDaPreAnalise<ConclusaoDaPreAnaliseDto> | null {
    const cadastro = cadastroDoComando(this.leitura);
    if (!cadastro) return null;
    const versao = this.gravacao.versaoDasMarcacoes();
    const pedido = {
      ...(versao ? { versaoDasMarcacoes: versao } : {}),
      marcacoes: this.todasAsMarcacoes(),
    };
    return { ...cadastro, pedido };
  }

  private todasAsMarcacoes(): ConclusaoDaPreAnaliseDto['marcacoes'] {
    const respostas = this.gravacao.respostasEmTela();
    return (this.leitura.cadastro()?.itensDeConferencia ?? []).flatMap(({ chave }) => {
      const resposta = respostas[chave];
      return resposta ? [{ chave, resposta }] : [];
    });
  }

  /** Sem confirmação, a gravação continua suspensa: a conclusão pode ter sido registrada. */
  private encerrar(desfecho: DesfechoDoComando, exito: string): void {
    if (desfecho === 'sem-confirmacao') {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    this.gravacao.retomar();
    if (desfecho === 'recusado') {
      this.reagirARecusa();
      return;
    }
    this.atos.descartar();
    this.leitura.concluirAcao(exito);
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
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }
}
