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
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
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

import { SituacaoDoEnvioComponent } from '../../comum-das-bancas/situacao-do-envio.component';
import type { CadastroDosArquivos } from '../cadastro/arquivos-do-documento.component';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { contadorDoTexto, erroAVistaDaJustificativa, erroDaJustificativa } from '../justificativa';
import { antesDaDevolucao, conclusaoDaDevolucao } from './conclusao-da-devolucao';
import {
  DevolucaoDoCadastro,
  MENSAGENS_DA_DEVOLUCAO,
  type DevolucaoAEnviar,
} from './devolucao-do-cadastro';

let semente = 0;

@Component({
  selector: 'sel-devolver-cadastro-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SituacaoDoEnvioComponent,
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

  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly leitura = inject(LeituraDoCadastro);
  protected readonly devolucao = inject(DevolucaoDoCadastro);

  protected readonly id = `sel-devolver-${++semente}`;
  protected readonly mensagens = MENSAGENS_DA_DEVOLUCAO;
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  private readonly conferido = signal(false);
  protected readonly restaurarFoco = signal(true);
  protected readonly contador = computed(() => contadorDoTexto(this.devolucao.rascunho()));
  protected readonly situacao = this.devolucao.envio.situacao;
  /** Enquanto o resultado do envio não é conhecido, a justificativa não muda. */
  protected readonly travado = this.devolucao.envio.emAndamento;
  protected readonly justificativaEnviada = computed(() =>
    this.travado() ? this.devolucao.envio.enviado()?.pedido.justificativa : undefined,
  );
  /** O que impede fechar o diálogo, dito enquanto se espera a API. */
  protected readonly operacaoEmCurso = computed(() => {
    if (this.situacao() === 'enviando') return 'Aguarde a devolução do cadastro terminar.';
    return this.situacao() === 'consultando' ? 'Aguarde a consulta da situação terminar.' : null;
  });
  protected readonly impedidaPor = computed(() => (this.travado() ? null : this.impedimentos()));
  protected readonly idDoImpedimento = computed(() => {
    if (this.travado()) return `${this.id}-sem-resultado`;
    if (this.carregando()) return `${this.id}-carregando`;
    return this.impedimentos() ? `${this.id}-impedida` : null;
  });

  constructor() {
    this.justificativa.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((texto) => this.devolucao.rascunho.set(texto));
    effect(() => {
      const aberto = this.aberto();
      untracked(() => (aberto ? this.iniciar() : this.devolucao.rascunho.set('')));
    });
  }

  /** O botão que abriu o diálogo sai da tela: a página leva o foco ao que houve. */
  fecharSemDevolverOFoco(): void {
    this.restaurarFoco.set(false);
    this.aberto.set(false);
  }

  protected erroExibido(): string {
    const aVista = erroAVistaDaJustificativa(this.devolucao.rascunho(), this.conferido());
    return erroDoCampo(this.devolucao.recusa(), 'justificativa', aVista);
  }

  protected cancelar(): void {
    if (!this.operacaoEmCurso()) this.aberto.set(false);
  }

  protected async enviar(): Promise<void> {
    if (this.idDoImpedimento() !== null) return;
    const pedido = this.pedidoPreenchido();
    if (!pedido) {
      levarOFocoARecusa(this.injector, this.id);
      return;
    }
    this.devolucao.registrarEnvio(pedido.pedido.justificativa);
    const resultado = await this.devolucao.envio.enviar(pedido, this.consultaDe(pedido));
    if (resultado === 'recusado' && !this.destroyRef.destroyed) {
      levarOFocoARecusa(this.injector, this.id);
    }
  }

  /** A consulta que reconhece a devolução enviada, a partir do que o cadastro tinha antes. */
  private consultaDe(comando: DevolucaoAEnviar) {
    const antes = antesDaDevolucao(this.leitura.cadastro());
    const reconhecer = conclusaoDaDevolucao(antes, comando.pedido.justificativa);
    const leitura = this.leitura;
    return () => leitura.consultarSituacao(comando, reconhecer);
  }

  private iniciar(): void {
    this.restaurarFoco.set(true);
    this.conferido.set(false);
    const enviada =
      this.situacao() === 'livre'
        ? undefined
        : this.devolucao.envio.enviado()?.pedido.justificativa;
    // Primeiro o que se escrevia, quando o diálogo volta à tela; depois o texto guardado; por
    // último o enviado. Sem saber o resultado, a tela mostra o enviado, qualquer que seja o campo.
    this.justificativa.reset(
      this.devolucao.rascunho() || this.devolucao.textoGuardado() || (enviada ?? ''),
    );
  }

  private pedidoPreenchido(): DevolucaoAEnviar | null {
    this.conferido.set(true);
    if (erroDaJustificativa(this.justificativa.value) !== '') return null;
    const justificativa = this.justificativa.value.trim();
    return { ...this.cadastro(), etag: this.etag(), pedido: { justificativa } };
  }
}
