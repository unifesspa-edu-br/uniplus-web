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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { ComandoSobreOCadastro, PedidoDeDevolucaoDto } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
  erroDoCampo,
} from '@uniplus/shared-ui/components';

import type { CadastroDosArquivos } from '../cadastro/arquivos-do-documento.component';
import {
  contadorDaJustificativa,
  erroAVistaDaJustificativa,
  erroDaJustificativa,
} from '../justificativa';
import { DevolucaoDoCadastro } from './devolucao-do-cadastro';

let semente = 0;

@Component({
  selector: 'sel-devolver-cadastro-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextareaComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './devolver-cadastro-dialog.component.html',
})
export class DevolverCadastroDialogComponent {
  readonly cadastro = input.required<CadastroDosArquivos>();
  readonly etag = input.required<string>();
  readonly carregando = input.required<boolean>();
  /** Por que o cadastro não pode ser devolvido agora; nulo quando pode. */
  readonly impedimentos = input.required<readonly string[] | null>();
  readonly aberto = model(false);
  readonly devolvido = output<void>();
  readonly recusado = output<void>();

  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly devolucao = inject(DevolucaoDoCadastro);

  protected readonly id = `sel-devolver-${++semente}`;
  protected readonly fraseDaOperacao = 'Aguarde a devolução do cadastro terminar.';
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  private readonly conferido = signal(false);
  protected readonly restaurarFoco = signal(true);
  protected readonly contador = computed(() => contadorDaJustificativa(this.devolucao.rascunho()));
  /** O envio sem confirmação se repete mesmo impedido: ele pode já ter sido gravado. */
  protected readonly impedidaPor = computed(() =>
    this.devolucao.envio.semConfirmacao() ? null : this.impedimentos(),
  );
  protected readonly idDoImpedimento = computed(() => {
    if (this.devolucao.envio.semConfirmacao()) return null;
    if (this.carregando()) return `${this.id}-carregando`;
    return this.impedimentos() ? `${this.id}-impedida` : null;
  });
  protected readonly textoIncerto = computed(
    () => `${this.devolucao.envio.aviso()} O sistema não devolve duas vezes o mesmo cadastro.`,
  );

  constructor() {
    this.justificativa.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((texto) => this.devolucao.rascunho.set(texto));
    effect(() => {
      const aberto = this.aberto();
      untracked(() => (aberto ? this.iniciar() : this.devolucao.rascunho.set('')));
    });
  }

  protected erroExibido(): string {
    const aVista = erroAVistaDaJustificativa(this.devolucao.rascunho(), this.conferido());
    return erroDoCampo(this.devolucao.recusa(), 'justificativa', aVista);
  }

  protected cancelar(): void {
    if (!this.devolucao.envio.enviando()) this.aberto.set(false);
  }

  protected async enviar(): Promise<void> {
    if (this.devolucao.envio.enviando() || this.idDoImpedimento() !== null) return;
    const pedido = this.devolucao.envio.semConfirmacao() ?? this.pedidoPreenchido();
    if (!pedido) {
      levarOFocoARecusa(this.injector, this.id);
      return;
    }
    const desfecho = await this.devolucao.envio.enviar(pedido);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') this.concluir();
    else {
      if (desfecho === 'recusado') this.recusado.emit();
      levarOFocoARecusa(this.injector, this.id);
    }
  }

  private concluir(): void {
    // O botão que abriu o diálogo sai da tela: a página leva o foco ao aviso.
    this.restaurarFoco.set(false);
    this.aberto.set(false);
    this.justificativa.reset();
    this.devolvido.emit();
  }

  private iniciar(): void {
    this.restaurarFoco.set(true);
    this.conferido.set(false);
    const pendente = this.devolucao.envio.semConfirmacao();
    this.justificativa.reset(pendente?.pedido.justificativa ?? this.devolucao.rascunho());
  }

  private pedidoPreenchido(): ComandoSobreOCadastro<PedidoDeDevolucaoDto> | null {
    this.conferido.set(true);
    if (erroDaJustificativa(this.justificativa.value) !== '') return null;
    const justificativa = this.justificativa.value.trim();
    return { ...this.cadastro(), etag: this.etag(), pedido: { justificativa } };
  }
}
