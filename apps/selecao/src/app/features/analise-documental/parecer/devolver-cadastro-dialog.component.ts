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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';

import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import type { CadastroDosArquivos } from '../cadastro/arquivos-do-documento.component';
import { DevolucaoDoCadastro, type DevolucaoAEnviar } from './devolucao-do-cadastro';

const LIMITE_DA_JUSTIFICATIVA = 500;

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
  readonly aberto = model(false);
  readonly devolvido = output<void>();
  readonly recusado = output<void>();

  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly devolucao = inject(DevolucaoDoCadastro);

  protected readonly id = `sel-devolver-${++semente}`;
  protected readonly fraseDaOperacao = 'Aguarde a devolução do cadastro terminar.';
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  private readonly digitado = toSignal(this.justificativa.valueChanges, { initialValue: '' });
  private readonly conferido = signal(false);
  protected readonly restaurarFoco = signal(true);
  protected readonly contador = computed(
    () => `${this.digitado().length} de ${LIMITE_DA_JUSTIFICATIVA} caracteres`,
  );
  protected readonly idDoImpedimento = computed(() =>
    this.carregando() && !this.devolucao.semConfirmacao() ? `${this.id}-carregando` : null,
  );
  protected readonly textoIncerto = computed(
    () => `${this.devolucao.aviso()} O sistema não devolve duas vezes o mesmo cadastro.`,
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
    effect(() => {
      const digitada = this.aberto() && this.digitado().trim() !== '';
      untracked(() => this.devolucao.temJustificativaDigitada.set(digitada));
    });
  }

  protected erroDaJustificativa(): string {
    const daApi = this.devolucao.recusa().campos['justificativa'];
    return daApi ?? (this.conferido() ? this.erroDePreenchimento() : '');
  }

  protected cancelar(): void {
    if (!this.devolucao.enviando()) this.aberto.set(false);
  }

  protected async enviar(): Promise<void> {
    if (this.devolucao.enviando() || this.idDoImpedimento() !== null) return;
    const pedido = this.devolucao.semConfirmacao() ?? this.pedidoPreenchido();
    if (!pedido) {
      levarOFocoARecusa(this.injector, this.id);
      return;
    }
    const desfecho = await this.devolucao.devolver(pedido);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'devolvido') this.concluir();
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
    const pendente = this.devolucao.semConfirmacao();
    if (!pendente) this.devolucao.descartar();
    this.justificativa.reset(pendente?.justificativa ?? '');
  }

  private pedidoPreenchido(): DevolucaoAEnviar | null {
    this.conferido.set(true);
    if (this.erroDePreenchimento() !== '') return null;
    const justificativa = this.justificativa.value.trim();
    return { ...this.cadastro(), etag: this.etag(), justificativa };
  }

  private erroDePreenchimento(): string {
    const texto = this.justificativa.value.trim();
    if (texto === '') return 'Escreva a justificativa.';
    return texto.length > LIMITE_DA_JUSTIFICATIVA
      ? `A justificativa pode ter no máximo ${LIMITE_DA_JUSTIFICATIVA} caracteres.`
      : '';
  }
}
