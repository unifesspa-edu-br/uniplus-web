import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ChamadasApi,
  type FaseDeChamadas,
  type PedidoDeProrrogacao,
} from '@uniplus/shared-data/ingresso';
import {
  CampoDeDataEHoraComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  TextareaComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { campoDoInstante, formatarDataBr, instanteDoCampo } from '@uniplus/shared-utils';

const TAMANHO_MAXIMO_DO_MOTIVO = 500;

const CAMPO_DO_CODIGO = { novo_fim_invalido: 'fim', motivo_da_prorrogacao_invalido: 'motivo' };

/** As recusas da chamada mostram o texto da própria API. */
const TEXTOS = { prefixos: ['uniplus.ingresso.chamada.'], textos: {} };

let semente = 0;

function identificacaoDoPedido(pedido: PedidoDeProrrogacao): string {
  return `novo fim em ${formatarDataBr(pedido.fimDoEnvio, 'datetime')}`;
}

function novoFormulario() {
  return new FormGroup({
    fim: new FormControl('', { nonNullable: true, validators: Validators.required }),
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.pattern(/\S/),
        Validators.required,
        Validators.maxLength(TAMANHO_MAXIMO_DO_MOTIVO),
      ],
    }),
  });
}

/**
 * Adia o fim do envio de uma chamada publicada. Um envio sem resposta fica retido: reabrir o
 * diálogo mostra o mesmo pedido, sem edição, para ser repetido com a mesma chave.
 */
@Component({
  selector: 'ing-adiar-chamada-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    CampoDeDataEHoraComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './adiar-chamada-dialog.component.html',
})
export class AdiarChamadaDialogComponent {
  readonly chamada = input.required<FaseDeChamadas & { readonly chamadaId: string }>();
  readonly fimAtual = input.required<string>();
  /** A API aceitou o adiamento: quem mostra a chamada deve lê-la de novo. */
  readonly adiada = output<void>();

  protected readonly fraseDaOperacao = 'Aguarde o adiamento terminar.';
  protected readonly idDoCorpo = `ing-adiar-chamada-${++semente}`;
  protected readonly formulario = novoFormulario();
  private readonly tentou = signal(false);

  private readonly api = inject(ChamadasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly chamadaId = computed(() => this.chamada().chamadaId);
  /** Fecha sozinho quando a chamada muda: o que está preenchido é da anterior. */
  protected readonly visivel = linkedSignal({
    source: () => this.chamadaId(),
    computation: () => false,
  });
  protected readonly pedido = computed(() => {
    this.chamadaId();
    return untracked(() => new PedidoIncerto(identificacaoDoPedido));
  });
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DO_CODIGO, TEXTOS),
  );
  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');

  abrir(): void {
    this.tentou.set(false);
    this.pedido().reabrir(
      (retido) => this.restaurar(retido),
      () => this.limpar(),
    );
    this.visivel.set(true);
  }

  protected erroDoFim(): string {
    const falta = this.tentou() && this.formulario.controls.fim.invalid;
    return erroDoCampo(this.recusa(), 'fim', falta ? 'Informe a data e a hora do novo fim.' : '');
  }

  protected erroDoMotivo(): string {
    const falta = this.tentou() && this.formulario.controls.motivo.invalid;
    return erroDoCampo(
      this.recusa(),
      'motivo',
      falta ? 'Informe o motivo, com até 500 caracteres.' : '',
    );
  }

  protected aoMudarAVisibilidade(visivel: boolean): void {
    if (!visivel) this.visivel.set(false);
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.visivel.set(false);
  }

  protected async adiar(): Promise<void> {
    const pedido = this.pedido();
    const corpo = pedido.retido() ?? this.corpoDoFormulario();
    if (corpo === null || pedido.envio.enviando()) return;
    const rota = this.chamada();
    // O que está na tela é o que foi enviado: nada muda até a resposta.
    this.formulario.disable();
    const aceito = await pedido.enviar(corpo, corpo, (contexto) =>
      this.api.prorrogar(rota, corpo, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedido() === pedido) this.concluirEnvio(aceito);
  }

  private corpoDoFormulario(): PedidoDeProrrogacao | null {
    this.tentou.set(true);
    const { fim, motivo } = this.formulario.getRawValue();
    const fimDoEnvio = instanteDoCampo(fim);
    if (this.formulario.invalid || fimDoEnvio === null) {
      this.focarPrimeiroInvalido();
      return null;
    }
    return { fimDoEnvio, motivo: motivo.trim() };
  }

  private focarPrimeiroInvalido(): void {
    const invalido = () =>
      document.querySelector<HTMLElement>(`#${this.idDoCorpo} [aria-invalid="true"]`);
    afterNextRender(() => invalido()?.focus(), { injector: this.injector });
  }

  private concluirEnvio(aceito: boolean): void {
    if (!aceito) {
      this.travarSeIncerto();
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    this.notificacoes.success('Fim do envio adiado');
    this.visivel.set(false);
    this.adiada.emit();
  }

  /** Com o resultado incerto o pedido não muda, para a repetição levar a mesma chave. */
  private travarSeIncerto(): void {
    if (this.envio().incerta()) this.formulario.disable();
    else this.formulario.enable();
  }

  private restaurar(retido: PedidoDeProrrogacao): void {
    this.formulario.setValue({
      fim: campoDoInstante(retido.fimDoEnvio),
      motivo: retido.motivo,
    });
    this.formulario.disable();
  }

  private limpar(): void {
    this.formulario.enable();
    this.formulario.reset();
  }
}
