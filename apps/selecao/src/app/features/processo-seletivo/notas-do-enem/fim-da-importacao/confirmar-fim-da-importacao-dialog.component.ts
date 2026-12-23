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
import { STATUS_HTTP, type EnvioDoComando } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ConfirmacoesDaImportacaoDasNotasApi,
  type EtapaDaImportacao,
  type SituacaoDaImportacaoDasNotasDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { tap } from 'rxjs';
import { EnviosDaConfirmacao } from './envios-da-confirmacao';
import type { PendenciaDaLeitura } from './leitura-da-importacao';
import { TEXTOS } from './textos-do-fim-da-importacao';

/** A API leva o motivo pronto: nenhum código recusado precisa de texto da tela. */
const SEM_TEXTOS_PROPRIOS = { prefixos: [], textos: {} };

/** A API responde 200, e não 201, quando já havia uma confirmação que vale. */
const JA_CONFIRMADA = 200;

/** Depois destas recusas os dados podem ter mudado: a pessoa confere antes de confirmar de novo. */
const PEDEM_CONFERENCIA: readonly number[] = [STATUS_HTTP.CONFLITO, STATUS_HTTP.RECUSA_DE_NEGOCIO];

const AVISO_DA_PENDENCIA: Readonly<Record<PendenciaDaLeitura, string>> = {
  atualizando: TEXTOS.aguardeAAtualizacao,
  falhou: TEXTOS.releituraFalhou,
};

let semente = 0;

function cabeConfirmar(situacao: SituacaoDaImportacaoDasNotasDto): boolean {
  const semImpedimento = situacao.impedimentos.length === 0;
  return situacao.contaPodeConfirmar && situacao.confirmacao?.vale !== true && semImpedimento;
}

/** A segunda confirmação: mostra o resumo e avisa que o cálculo da classificação vai começar. */
@Component({
  selector: 'sel-confirmar-fim-da-importacao-dialog',
  standalone: true,
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmar-fim-da-importacao-dialog.component.html',
  styleUrl: './fim-da-importacao.css',
})
export class ConfirmarFimDaImportacaoDialogComponent {
  readonly etapa = input.required<EtapaDaImportacao>();
  readonly situacao = input.required<SituacaoDaImportacaoDasNotasDto>();
  /** A releitura em curso ou que falhou: o resumo mostrado pode ser o anterior. */
  readonly pendencia = input.required<PendenciaDaLeitura | null>();
  readonly aberto = model(false);
  /** A situação pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();
  readonly confirmada = output<void>();

  private readonly api = inject(ConfirmacoesDaImportacaoDasNotasApi);
  private readonly envios = inject(EnviosDaConfirmacao);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly TEXTOS = TEXTOS;
  protected readonly idDoCorpo = `sel-confirmar-fim-da-importacao-${++semente}`;
  protected readonly idDoAviso = `${this.idDoCorpo}-mudou`;
  /** Por que não cabe uma confirmação nova agora; vazio quando cabe. */
  protected readonly aviso = computed(() => {
    const envio = this.envio();
    // O pedido sem resposta se repete, e a recusa que pede conferência já diz o que fazer.
    if (envio.incerta() || envio.enviando() || this.exigeConferencia()) return '';
    const pendencia = this.pendencia();
    if (pendencia !== null) return AVISO_DA_PENDENCIA[pendencia];
    return cabeConfirmar(this.situacao()) ? '' : TEXTOS.situacaoMudou;
  });
  protected readonly envio = computed(() => this.envios.daEtapa(this.etapa()));
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), {}, SEM_TEXTOS_PROPRIOS),
  );
  /** O resultado incerto fica de fora: ali cabe repetir o mesmo pedido, inclusive no 409. */
  protected readonly exigeConferencia = computed(
    () =>
      !this.envio().incerta() &&
      PEDEM_CONFERENCIA.includes(this.envio().recusa()?.problema?.status ?? 0),
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    const envio = this.envio();
    if (envio.enviando() || this.aviso()) return;
    const etapa = this.etapa();
    let status = 0;
    const aceito = await envio.enviar(null, (chave) =>
      this.api.confirmar(etapa, chave).pipe(tap((resultado) => (status = resultado.status))),
    );
    if (this.destroyRef.destroyed || this.envio() !== envio) return;
    if (aceito) this.concluir(status);
    else this.mostrarRecusa(envio);
  }

  private iniciar(): void {
    const envio = this.envio();
    if (!envio.incerta() && !envio.enviando()) envio.recomecar();
  }

  private concluir(status: number): void {
    const titulo = status === JA_CONFIRMADA ? TEXTOS.jaEstavaConfirmado : TEXTOS.confirmado;
    this.notificacoes.success(titulo, TEXTOS.calculoIniciado);
    this.aberto.set(false);
    this.atualizar.emit();
    this.confirmada.emit();
  }

  private mostrarRecusa(envio: EnvioDoComando): void {
    if (envio.incerta() || this.exigeConferencia()) this.atualizar.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }
}
