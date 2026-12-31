import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ManifestacoesDeInteresseApi,
  type DefinirPrazoDaManifestacaoRequest,
  type LocalDaManifestacao,
  type PrazoDaManifestacaoDto,
} from '@uniplus/shared-data/selecao';
import {
  CampoDeDataEHoraComponent,
  ConferenciaDaGravacaoComponent,
  IndisponivelPeloMotivoDirective,
  MENSAGEM_DE_DATA_INCOMPLETA,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';
import { pedidoDoPrazo, preenchimentoDoPrazo, type PrazoPreenchido } from './prazo-da-manifestacao';
import { recusaDoPrazo } from './recusas-do-prazo';
import type { SituacaoDoPrazo } from './leitura-do-prazo';

type CampoDoFormulario = 'inicio' | 'fim';

const INFORME: Readonly<Record<CampoDoFormulario, string>> = {
  inicio: 'Informe a data e a hora em que o prazo começa.',
  fim: 'Informe a data e a hora em que o prazo termina.',
};

function identificacaoDoPedido({ inicio, fim }: DefinirPrazoDaManifestacaoRequest): string {
  return `prazo de ${instanteLegivel(inicio)} até ${instanteLegivel(fim)}`;
}

let semente = 0;

/**
 * Registra o prazo da chamada ou altera o que ela já tem. Só se preenche na primeira leitura e
 * depois de gravar: a recusa não apaga o que a pessoa digitou.
 */
@Component({
  selector: 'ing-formulario-do-prazo',
  standalone: true,
  imports: [
    CampoDeDataEHoraComponent,
    ConferenciaDaGravacaoComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="grid gap-3" [formGroup]="form" (ngSubmit)="registrar()">
      <ui-recusa-no-dialogo [recusa]="recusa()" [complemento]="pedido.aviso()" />
      <p class="u-body-sm">
        Antes de o prazo começar, o início e o fim podem mudar. Depois que começa, o início não muda
        e o fim só pode ser adiado.
        @if (temPrazo()) {
          Alterar o prazo mantém as confirmações já recebidas.
        }
      </p>
      <fieldset class="min-w-0" [disabled]="emAndamento() || envio.incerta()">
        <legend class="sr-only">Início e fim do prazo</legend>
        <div class="form-grid">
          <ui-campo-de-data-e-hora
            rotulo="Início do prazo"
            [obrigatorio]="true"
            [controle]="form.controls.inicio"
            [erro]="erroDe('inicio')"
          />
          <ui-campo-de-data-e-hora
            rotulo="Fim do prazo"
            ajuda="Hora de Belém. O minuto informado vale até o último segundo."
            [obrigatorio]="true"
            [controle]="form.controls.fim"
            [erro]="erroDe('fim')"
          />
        </div>
      </fieldset>
      <ui-conferencia-da-gravacao
        [conferindo]="aguardandoReleitura()"
        [destino]="tituloDoPrazo"
        (conferirDeNovo)="conferirDeNovo.emit()"
      />
      <div>
        <button
          type="submit"
          class="btn btn--primary"
          [uiIndisponivelPeloMotivo]="emAndamento() ? idDaEspera : null"
          [attr.aria-busy]="emAndamento() ? 'true' : null"
        >
          @if (emAndamento()) {
            <ui-spinner spinnerSize="sm" [decorativo]="true" />
          }
          {{ pedido.retido() ? 'Repetir envio' : 'Registrar prazo' }}
        </button>
        @if (espera(); as motivo) {
          <span class="u-body-sm" [class.sr-only]="emAndamento()" [id]="idDaEspera">
            {{ motivo }}
          </span>
        }
      </div>
    </form>
  `,
})
export class FormularioDoPrazoComponent {
  readonly local = input.required<LocalDaManifestacao>();
  /** `undefined` enquanto a leitura não responde. */
  readonly prazo = input.required<PrazoDaManifestacaoDto | null | undefined>();
  readonly situacao = input.required<SituacaoDoPrazo>();
  /** A chamada tem prazo. */
  readonly temPrazo = input.required<boolean>();
  readonly temCampoDoNumero = input.required<boolean>();
  /** O elemento onde procurar a recusa que recebe o foco. */
  readonly idDoCorpo = input.required<string>();
  /** O título que recebe o foco quando a conferência do prazo gravado termina. */
  readonly idDoTitulo = input.required<string>();
  /** Um envio terminou, aceito ou não: o prazo atual pode ter mudado. */
  readonly enviado = output<void>();
  /** A consulta do prazo gravado não terminou e a pessoa a pediu de novo. */
  readonly conferirDeNovo = output<void>();
  readonly recusaDoNumero = output<string>();
  /** O `id` do aviso enquanto o envio não termina ou segue sem confirmação; `null` fora disso. */
  readonly emEspera = output<string | null>();

  private readonly api = inject(ManifestacoesDeInteresseApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pedido = new PedidoIncerto(identificacaoDoPedido);
  protected readonly envio = this.pedido.envio;
  protected readonly aguardandoReleitura = signal(false);
  protected readonly tituloDoPrazo = () => document.getElementById(this.idDoTitulo());
  protected readonly emAndamento = computed(
    () => this.envio.enviando() || this.aguardandoReleitura(),
  );
  protected readonly idDaEspera = `ing-registro-do-prazo-${++semente}`;
  protected readonly form = new FormGroup({
    inicio: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fim: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly recusa = computed(() =>
    recusaDoPrazo(this.envio.recusa(), this.temCampoDoNumero()),
  );
  private readonly conferencia = viewChild(ConferenciaDaGravacaoComponent);
  /** Trocar de chamada agora perderia o envio e a chave com que ele se repete. */
  protected readonly espera = computed(() => {
    if (this.conferencia()?.visivel()) return 'Aguarde a conferência do prazo registrado.';
    if (this.emAndamento()) return 'Aguarde o registro do prazo terminar.';
    return this.envio.incerta() ? 'Repita o envio antes de trocar de chamada.' : '';
  });
  private readonly conferido = signal(false);
  private preenchido: PrazoPreenchido | null = null;
  private aPreencher = true;

  constructor() {
    effect(() => this.emEspera.emit(this.espera() ? this.idDaEspera : null));
    effect(() => {
      const prazo = this.prazo();
      const situacao = this.situacao();
      if (this.aguardandoReleitura() && situacao === 'falha') {
        this.aPreencher = false;
        this.aguardandoReleitura.set(false);
      }
      if (prazo === undefined || !this.aPreencher) return;
      this.aPreencher = false;
      if (prazo !== null) untracked(() => this.preencher(preenchimentoDoPrazo(prazo)));
      this.aguardandoReleitura.set(false);
    });
  }

  /** A recusa da API vence a de preenchimento, que só vale depois de a pessoa tentar enviar. */
  protected erroDe(campo: CampoDoFormulario): string {
    const controle = this.form.controls[campo];
    const local = this.conferido() && controle.invalid ? this.erroDoPreenchimento(campo) : '';
    return this.recusa().campos[campo] ?? local;
  }

  protected async registrar(): Promise<void> {
    if (this.emAndamento()) return;
    this.conferido.set(true);
    const retido = this.pedido.retido();
    if (retido === null && this.form.invalid) {
      this.pedido.descartar();
      this.focarNaRecusa();
      return;
    }
    await this.enviar(retido ?? pedidoDoPrazo(this.form.getRawValue(), this.preenchido));
  }

  private async enviar(pedido: DefinirPrazoDaManifestacaoRequest): Promise<void> {
    const local = this.local();
    const aceito = await this.pedido.enviar(pedido, pedido, (contexto) =>
      this.api.definirPrazo(local, pedido, contexto),
    );
    if (this.destroyRef.destroyed) return;
    this.recusaDoNumero.emit(this.recusa().campos['numero'] ?? '');
    if (aceito) this.concluir(pedido);
    else this.focarNaRecusa();
    this.enviado.emit();
  }

  private concluir(pedido: DefinirPrazoDaManifestacaoRequest): void {
    this.preenchido = preenchimentoDoPrazo(pedido);
    this.aPreencher = true;
    this.aguardandoReleitura.set(true);
    this.conferido.set(false);
    this.notificacoes.success('Prazo registrado');
  }

  private preencher(preenchido: PrazoPreenchido): void {
    this.preenchido = preenchido;
    this.form.setValue(preenchido.campos);
  }

  private focarNaRecusa(): void {
    levarOFocoARecusa(this.injector, this.idDoCorpo());
  }

  private erroDoPreenchimento(campo: CampoDoFormulario): string {
    return this.form.controls[campo].hasError('incompleta')
      ? MENSAGEM_DE_DATA_INCOMPLETA
      : INFORME[campo];
  }
}
