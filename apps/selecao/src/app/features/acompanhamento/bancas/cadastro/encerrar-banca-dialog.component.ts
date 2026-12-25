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
  untracked,
} from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CadastroDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from '../envios-das-bancas';
import {
  RECUSAS_DO_CADASTRO,
  TEXTO_DA_RESPOSTA_INCERTA,
  TEXTO_DO_ENCERRAMENTO,
} from './textos-do-cadastro';

let semente = 0;

/**
 * Confirma o encerramento de uma banca. Com pendência a API recusa e diz quantas são; o diálogo
 * continua aberto com esse texto.
 */
@Component({
  selector: 'sel-encerrar-banca-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      #dialogo
      [(visible)]="aberto"
      [heading]="'Encerrar banca — ' + nome()"
      [operacaoEmCurso]="envio().enviando() ? 'Aguarde o encerramento terminar.' : null"
    >
      <div [id]="idDoCorpo">
        <ui-recusa-no-dialogo
          [recusa]="recusa()"
          [textoIncerto]="textoIncerto"
          [complemento]="pedido().aviso()"
        />
        <p>{{ textoDoEncerramento }}</p>
      </div>
      <ng-container uiDialogFooter>
        <button
          type="button"
          class="btn btn--tertiary btn--rect"
          [uiIndisponivelPeloMotivo]="envio().enviando() ? dialogo.idDaOperacao : null"
          (click)="cancelar()"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          [uiIndisponivelPeloMotivo]="envio().enviando() ? dialogo.idDaOperacao : null"
          [attr.aria-busy]="envio().enviando() ? 'true' : null"
          (click)="encerrar()"
        >
          @if (envio().enviando()) {
            <ui-spinner spinnerSize="sm" [decorativo]="true" />
          }
          {{ pedido().retido() ? 'Repetir envio' : 'Encerrar banca' }}
        </button>
      </ng-container>
    </ui-dialog>
  `,
})
export class EncerrarBancaDialogComponent {
  readonly local = input.required<LocalDaBanca>();
  readonly nome = input.required<string>();
  readonly aberto = model(false);
  /** As bancas podem ter mudado: quem as mostra deve lê-las de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(CadastroDasBancasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly idDoCorpo = `sel-encerrar-banca-${++semente}`;
  protected readonly textoDoEncerramento = TEXTO_DO_ENCERRAMENTO;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;
  protected readonly pedido = computed(() => this.envios.daBanca(this.local()).encerramento);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), {}, RECUSAS_DO_CADASTRO),
  );

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      const pedido = this.pedido();
      untracked(() =>
        pedido.reabrir(
          () => undefined,
          () => undefined,
        ),
      );
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async encerrar(): Promise<void> {
    if (this.envio().enviando()) return;
    const pedido = this.pedido();
    const local = this.local();
    const nome = pedido.retido() ?? this.nome();
    const aceito = await pedido.enviar(nome, null, (contexto) =>
      this.api.encerrar(local, contexto),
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
    this.notificacoes.success('Banca encerrada');
    this.aberto.set(false);
    this.atualizar.emit();
  }
}
