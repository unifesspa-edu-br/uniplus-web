import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CadastroDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from '../envios-das-bancas';
import type { RetidoDaDuracao } from '../pedidos-incertos-da-composicao';
import { TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import {
  AJUDA_DA_DURACAO,
  FALTA_A_DURACAO,
  RECUSAS_DO_CADASTRO,
  complementoDaRecusa,
  TEXTO_DA_GRAVACAO_INCERTA,
} from './textos-do-cadastro';

const CAMPO_DA_RECUSA = { duracao_da_entrevista_invalida: 'duracao' };

let semente = 0;

/** Informa quanto dura a entrevista de uma análise. */
@Component({
  selector: 'sel-duracao-da-entrevista-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duracao-da-entrevista-dialog.component.html',
})
export class DuracaoDaEntrevistaDialogComponent {
  /** A análise: o `bancaId` é o da banca que o edital declara. */
  readonly analise = input.required<LocalDaBanca>();
  readonly nomeDaAnalise = input.required<string>();
  readonly duracaoEmMinutos = input.required<number | null>();
  readonly revisao = input.required<string>();
  readonly aberto = model(false);
  /** A duração pode ter mudado: quem a mostra deve ler de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(CadastroDasBancasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly duracao = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/^[1-9]\d{0,3}$/)],
  });
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-duracao-da-entrevista-${++semente}`;
  protected readonly ajuda = AJUDA_DA_DURACAO;
  protected readonly textoIncerto = TEXTO_DA_GRAVACAO_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;

  protected readonly pedido = computed(() => this.envios.daBanca(this.analise()).duracao);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA, RECUSAS_DO_CADASTRO),
  );
  protected readonly complemento = computed(() =>
    complementoDaRecusa(this.recusa(), this.pedido().aviso()),
  );

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      this.analise();
      untracked(() => this.iniciar());
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erro(): string {
    const local = this.conferido() && this.duracao.invalid ? FALTA_A_DURACAO : '';
    return erroDoCampo(this.recusa(), 'duracao', local);
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    if (!this.pedido().retido() && this.duracao.invalid) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  private digitado(): RetidoDaDuracao {
    return { duracaoEmMinutos: Number(this.duracao.value), revisao: this.revisao() };
  }

  private async enviar(): Promise<void> {
    const pedido = this.pedido();
    const analise = this.analise();
    const retido = pedido.retido() ?? this.digitado();
    const { duracaoEmMinutos, revisao } = retido;
    const aceito = await pedido.enviar(retido, retido, (contexto) =>
      this.api.definirParametrosDaEntrevista(
        analise,
        {
          duracaoEmMinutos,
          toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
          toleranciaDeAtrasoDaBancaEmMinutos: null,
          antecedenciaMinimaDeAvisoEmHoras: null,
        },
        revisao,
        contexto,
      ),
    );
    if (!this.destroyRef.destroyed && this.pedido() === pedido) this.concluirEnvio(aceito);
  }

  private concluirEnvio(aceito: boolean): void {
    if (aceito) {
      this.concluir();
      return;
    }
    this.atualizar.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    this.notificacoes.success('Duração da entrevista informada');
    this.aberto.set(false);
    this.atualizar.emit();
  }

  private iniciar(): void {
    const pedido = this.pedido();
    pedido.reabrir(
      () => this.preencher(pedido.pendente()?.duracaoEmMinutos ?? null),
      () => this.preencher(this.duracaoEmMinutos()),
    );
  }

  private preencher(minutos: number | null): void {
    this.duracao.reset(minutos === null ? '' : String(minutos));
    this.conferido.set(false);
  }
}
