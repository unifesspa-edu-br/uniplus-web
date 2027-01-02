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
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
  type DesfechoDoComando,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  designacoesEmExercicioRequest,
  type DesignacaoEmExercicioNaBancaDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DialogComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  SelectComponent,
  SpinnerComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
  erroDoCampo,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
} from '@uniplus/shared-ui/components';

import { ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';
import { AtribuicaoDeCadastros, type PedidoDaAtribuicao } from './atribuicao-de-cadastros';
import {
  contadorDoTexto,
  erroAVistaDaJustificativa,
  erroDaJustificativa,
} from '../comum-das-bancas/justificativa';
import { MarcacaoDeCadastros } from './marcacao-de-cadastros';
import { opcoesDeDestino } from './opcoes-de-destino';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';

let semente = 0;

function justificativaValida(controle: AbstractControl<string>): ValidationErrors | null {
  return erroDaJustificativa(controle.value) ? { justificativa: true } : null;
}

/** Escolhe quem recebe os cadastros marcados e por quê; serve para atribuir e para redistribuir. */
@Component({
  selector: 'sel-atribuir-cadastros-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SelectComponent,
    SpinnerComponent,
    TextareaComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './atribuir-cadastros-dialog.component.html',
})
export class AtribuirCadastrosDialogComponent {
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly aberto = model(false);
  readonly carregandoLista = input.required<boolean>();
  readonly listaAtualizada = input.required<boolean>();
  readonly atribuido = output<PedidoDaAtribuicao>();
  readonly recusado = output<void>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly atribuicao = inject(AtribuicaoDeCadastros);
  protected readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly marcacao = inject(MarcacaoDeCadastros);

  private readonly numero = ++semente;
  protected readonly idDoCorpo = `sel-atribuir-cadastros-${this.numero}`;
  protected readonly idDasPessoas = `${this.idDoCorpo}-pessoas`;
  protected readonly idDoDestino = `${this.idDoCorpo}-destino`;
  protected readonly idDaLista = `${this.idDoCorpo}-lista`;
  protected readonly fraseDaOperacao = 'Aguarde a atribuição dos cadastros terminar.';

  private readonly pessoas = useApiResource<readonly DesignacaoEmExercicioNaBancaDto[]>(() =>
    this.aberto() && !this.atribuicao.envio.semConfirmacao()
      ? designacoesEmExercicioRequest(this.basePath, this.local())
      : undefined,
  );
  protected readonly carregandoPessoas = this.pessoas.isLoading;
  protected readonly semPessoas = computed(() => this.pessoas.data()?.length === 0);
  protected readonly opcoes = computed(() =>
    opcoesDeDestino(this.pessoas.data() ?? [], this.trabalho.emAndamento),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => textoDaFalhaDaLeitura(this.pessoas, this.problemI18n)),
    pendente: this.pessoas.isLoading,
    recarregar: () => this.pessoas.reload(),
    registro: computed(() => {
      const local = this.local();
      return `${local.processoId}|${local.faseId}|${local.etapaId}|${local.bancaId}`;
    }),
    destino: () => document.getElementById(this.idDoDestino),
  });

  protected readonly form = new FormGroup({
    designacaoId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    justificativa: new FormControl('', {
      nonNullable: true,
      validators: [justificativaValida],
    }),
  });
  private readonly justificativa = toSignal(this.form.controls.justificativa.valueChanges, {
    initialValue: '',
  });
  protected readonly contador = computed(() => contadorDoTexto(this.justificativa()));
  private readonly conferido = signal(false);
  protected readonly restaurarFoco = signal(true);
  protected readonly cadastros = computed(
    () => this.atribuicao.envio.semConfirmacao()?.cadastros ?? this.marcacao.marcados(),
  );
  /** `id` do texto que impede o envio; o preenchimento que falta é apontado no próprio campo. */
  protected readonly idDoImpedimento = computed(() => {
    if (this.atribuicao.envio.semConfirmacao()) return null;
    if (this.opcoes().length === 0) return this.idDasPessoas;
    return this.carregandoLista() || this.cadastros().length === 0 ? this.idDaLista : null;
  });
  protected readonly textoIncerto = computed(
    () => `${this.atribuicao.envio.aviso()} O sistema não atribui duas vezes o mesmo pedido.`,
  );
  protected readonly complemento = computed(() =>
    this.listaAtualizada() && !this.atribuicao.recusa().incerta
      ? 'A lista de cadastros foi atualizada.'
      : '',
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
    // A recusa das pessoas não diz se o acesso à banca terminou: a releitura da lista decide.
    effect(() => {
      if (ehRecusaDeAcesso(this.pessoas.problem())) untracked(() => this.recusado.emit());
    });
  }

  protected erroDoDestino(): string {
    const daApi = this.atribuicao.recusa().campos['designacaoId'];
    const falta = this.conferido() && this.form.controls.designacaoId.invalid;
    return daApi ?? (falta ? 'Escolha a pessoa que vai analisar.' : '');
  }

  protected erroDaJustificativa(): string {
    const { value } = this.form.controls.justificativa;
    const aVista = erroAVistaDaJustificativa(value, this.conferido());
    return erroDoCampo(this.atribuicao.recusa(), 'justificativa', aVista);
  }

  protected cancelar(): void {
    if (!this.atribuicao.envio.enviando()) this.aberto.set(false);
  }

  protected async enviar(): Promise<void> {
    if (this.atribuicao.envio.enviando() || this.idDoImpedimento() !== null) return;
    const pedido = this.atribuicao.envio.semConfirmacao() ?? this.pedidoPreenchido();
    if (!pedido) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    const desfecho = await this.atribuicao.envio.enviar(pedido);
    if (desfecho !== null && !this.destroyRef.destroyed) this.concluir(desfecho, pedido);
  }

  private concluir(desfecho: DesfechoDoComando, pedido: PedidoDaAtribuicao): void {
    if (desfecho === 'aceito') {
      // O botão que abriu o diálogo fica sem marcação: a página leva o foco ao aviso.
      this.restaurarFoco.set(false);
      this.aberto.set(false);
      this.atribuido.emit(pedido);
      return;
    }
    if (desfecho === 'recusado') this.recusado.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    this.restaurarFoco.set(true);
    this.conferido.set(false);
    const pendente = this.atribuicao.envio.semConfirmacao();
    if (!pendente) this.atribuicao.envio.descartar();
    this.form.reset({
      designacaoId: pendente?.destino.value ?? '',
      justificativa: pendente?.justificativa ?? '',
    });
  }

  private pedidoPreenchido(): PedidoDaAtribuicao | null {
    this.conferido.set(true);
    const { designacaoId, justificativa } = this.form.getRawValue();
    const destino = this.opcoes().find((opcao) => opcao.value === designacaoId);
    if (!destino || this.form.invalid) return null;
    return {
      local: this.local(),
      cadastros: this.cadastros(),
      destino,
      justificativa: justificativa.trim(),
    };
  }
}
