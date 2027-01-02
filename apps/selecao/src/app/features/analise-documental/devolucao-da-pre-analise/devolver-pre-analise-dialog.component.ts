import {
  ChangeDetectionStrategy,
  Component,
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { PreAnaliseDoConvocadoDto } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
  erroDoCampo,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';

import {
  contadorDoTexto,
  erroAVistaDaJustificativa,
  erroDaJustificativa,
} from '../../comum-das-bancas/justificativa';
import { avisoDoNovoEnvio } from './aviso-do-novo-envio';
import { DevolucaoDaPreAnalise } from './devolucao-da-pre-analise';
import { motivosParaNaoDevolver } from './pre-analise-do-convocado.component';

let sequencia = 0;

/** O aviso do que a devolução impede, a justificativa e a confirmação. */
@Component({
  selector: 'sel-devolver-pre-analise-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextareaComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './devolver-pre-analise-dialog.component.html',
})
export class DevolverPreAnaliseDialogComponent {
  /** A última leitura da pré-análise escolhida; nulo antes da primeira escolha. */
  readonly preAnalise = input.required<PreAnaliseDoConvocadoDto | null>();
  /** Por que a leitura da lista não permite confirmar agora; nulo quando permite. */
  readonly impedimentoDaLista = input.required<string | null>();
  readonly restaurarFoco = input.required<boolean>();
  readonly aberto = model(false);
  readonly confirmada = output<string>();
  readonly repetida = output<void>();
  readonly fechado = output<void>();

  private readonly injector = inject(Injector);
  protected readonly devolucao = inject(DevolucaoDaPreAnalise);
  protected readonly id = `sel-devolver-pre-analise-${++sequencia}`;
  protected readonly idDaExplicacao = `${this.id}-explicacao`;
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  private readonly conferido = signal(false);
  protected readonly enviando = this.devolucao.envio.enviando;
  protected readonly semConfirmacao = computed(() => this.devolucao.pendente() !== null);
  /** Enviado e sem resposta conhecida, o texto é o que foi, e não muda. */
  protected readonly justificativaEnviada = computed(() =>
    this.enviando() || this.semConfirmacao()
      ? this.devolucao.envio.enviado()?.pedido.justificativa
      : undefined,
  );
  protected readonly operacaoEmCurso = computed(() =>
    this.enviando() ? 'Aguarde a devolução da pré-análise terminar.' : null,
  );
  protected readonly aviso = computed(() => avisoDoNovoEnvio(this.preAnalise()?.formularios ?? []));
  /** A repetição não depende do que a lista mostra: o primeiro envio pode ter sido gravado. */
  protected readonly impedimentos = computed((): readonly string[] => {
    if (this.semConfirmacao()) return [];
    const daLista = this.impedimentoDaLista();
    if (daLista) return [daLista];
    const preAnalise = this.preAnalise();
    return preAnalise ? motivosParaNaoDevolver(preAnalise) : [];
  });
  protected readonly contador = computed(() => contadorDoTexto(this.devolucao.rascunho()));
  protected readonly tituloDaRecusa = computed(() =>
    this.devolucao.repeticaoRecusada()
      ? 'Não foi possível confirmar a devolução'
      : 'Não foi possível devolver a pré-análise',
  );
  protected readonly complementoDaRecusa = computed(() =>
    this.devolucao.repeticaoRecusada() ? 'Confira a situação da pré-análise na lista.' : '',
  );

  constructor() {
    this.justificativa.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((texto) => this.devolucao.rascunho.set(texto));
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  focarARecusa(): void {
    levarOFocoARecusa(this.injector, this.id);
  }

  protected erroExibido(): string {
    const aVista = erroAVistaDaJustificativa(this.devolucao.rascunho(), this.conferido());
    return erroDoCampo(this.devolucao.recusa(), 'justificativa', aVista);
  }

  protected cancelar(): void {
    if (!this.enviando()) this.aberto.set(false);
  }

  protected enviar(): void {
    if (this.enviando() || this.impedimentos().length > 0) return;
    if (this.semConfirmacao()) {
      this.repetida.emit();
      return;
    }
    this.conferido.set(true);
    if (erroDaJustificativa(this.justificativa.value) !== '') this.focarARecusa();
    else this.confirmada.emit(this.justificativa.value.trim());
  }

  private iniciar(): void {
    this.conferido.set(false);
    this.justificativa.reset(this.devolucao.rascunho());
  }
}
