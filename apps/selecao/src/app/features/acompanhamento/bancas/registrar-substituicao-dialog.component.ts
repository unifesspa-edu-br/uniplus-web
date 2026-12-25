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
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ComposicaoDasBancasApi,
  type ComposicaoDaBancaDto,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SelectComponent,
  SpinnerComponent,
  TextareaComponent,
  CampoDeDataEHoraComponent,
  MENSAGEM_DE_DATA_INCOMPLETA,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from './envios-das-bancas';
import {
  dicaSemQuemSubstitua,
  ehPresidencia,
  opcoesDeQuemSeSubstitui,
  opcoesDeQuemSubstitui,
  pessoasNaComposicao,
} from './opcoes-da-substituicao';
import { type DadosDaSubstituicao, pedidoDeSubstituicao } from './pedidos-da-composicao';
import type { RetidoDaSubstituicao } from './pedidos-incertos-da-composicao';
import { EscolhaDaPessoaComponent } from './portaria/escolha-da-pessoa.component';
import {
  TEXTO_DA_RESPOSTA_INCERTA,
  TEXTO_DO_ENVIO_SEM_RESPOSTA,
  erroDoCampo,
  recusaVista,
} from './recusas-da-composicao';
import { LIMITE_DO_MOTIVO, textoDoLimite } from './situacao-da-composicao';

type CampoDoFormulario =
  | 'substituida'
  | 'substituta'
  | 'portaria'
  | 'pessoa'
  | 'inicio'
  | 'fim'
  | 'motivo';

const CAMPO_DA_RECUSA: Readonly<Record<string, CampoDoFormulario>> = {
  substituida_nao_e_titular: 'substituida',
  substituta_nao_e_vice: 'substituta',
  substituta_nao_e_suplente: 'substituta',
  atua_em_banca_paralela_no_periodo: 'substituta',
  nao_se_aplica_a_analise: 'substituta',
  pessoa_nao_encontrada: 'substituta',
  pessoa_retirada: 'substituta',
  termo_em_verificacao: 'substituta',
  termo_recusado: 'substituta',
  termo_ausente: 'substituta',
  forma_da_substituta_invalida: 'substituta',
  periodo_da_substituicao_invalido: 'fim',
  motivo_invalido: 'motivo',
};

const INFORME: Readonly<Record<CampoDoFormulario, string>> = {
  substituida: 'Escolha quem será substituído.',
  substituta: 'Escolha quem substitui.',
  portaria: 'Escolha a portaria.',
  pessoa: 'Escolha quem substitui.',
  inicio: 'Informe a data e a hora em que a substituição começa.',
  fim: 'Informe a data e a hora em que a substituição termina.',
  motivo: 'Informe o motivo da substituição.',
};

let semente = 0;

/**
 * Registra a substituição de um titular por um período: durante ele, quem substitui atua no lugar
 * da pessoa substituída. A API confere quem pode substituir quem e o período, e cada recusa é dita
 * aqui.
 */
@Component({
  selector: 'sel-registrar-substituicao-dialog',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    CampoDeDataEHoraComponent,
    DialogComponent,
    EscolhaDaPessoaComponent,
    RecusaNoDialogoComponent,
    SelectComponent,
    SpinnerComponent,
    TextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registrar-substituicao-dialog.component.html',
})
export class RegistrarSubstituicaoDialogComponent {
  protected readonly fraseDaOperacao = 'Aguarde o registro da substituição terminar.';
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;

  readonly local = input.required<LocalDaBanca>();
  readonly composicao = input.required<ComposicaoDaBancaDto>();
  /** A análise que a banca faz: é ela que a portaria precisa cobrir. */
  readonly analiseId = input.required<string>();
  /** O que o formulário já traz preenchido ao abrir sem pedido pendente. */
  readonly dadosIniciais = input<Partial<DadosDaSubstituicao>>({});
  readonly aberto = model(false);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);

  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = inject(EnviosDasBancas);
  protected readonly pedidoIncerto = computed(() => this.envios.daBanca(this.local()).substituicao);
  protected readonly envio = computed(() => this.pedidoIncerto().envio);
  protected readonly idDoCorpo = `sel-registrar-substituicao-${++semente}`;
  protected readonly dicaDoMotivo = textoDoLimite(LIMITE_DO_MOTIVO);
  protected readonly conferido = signal(false);
  protected readonly recusa = computed(() => recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA));
  protected readonly quemSeSubstitui = computed(
    () =>
      this.pedidoIncerto().pendente()?.opcoesDeQuemSeSubstitui ??
      opcoesDeQuemSeSubstitui(this.composicao()),
  );
  protected readonly form = new FormGroup({
    substituida: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    substituta: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    daPortaria: new FormControl(false, { nonNullable: true }),
    portaria: new FormControl(
      { value: '', disabled: true },
      { nonNullable: true, validators: [Validators.required] },
    ),
    pessoa: new FormControl(
      { value: '', disabled: true },
      { nonNullable: true, validators: [Validators.required] },
    ),
    inicio: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fim: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITE_DO_MOTIVO)],
    }),
  });

  private readonly substituidaId = toSignal(this.form.controls.substituida.valueChanges, {
    initialValue: '',
  });
  private readonly escolha = viewChild(EscolhaDaPessoaComponent);
  protected readonly daPortaria = toSignal(this.form.controls.daPortaria.valueChanges, {
    initialValue: false,
  });
  /** A presidência só é substituída pelo vice, que está na composição. */
  protected readonly podeVirDaPortaria = computed(
    () => this.substituidaId() !== '' && !ehPresidencia(this.composicao(), this.substituidaId()),
  );
  protected readonly naComposicao = computed(() => pessoasNaComposicao(this.composicao()));
  protected readonly quemSubstitui = computed(
    () =>
      this.pedidoIncerto().pendente()?.opcoesDeQuemSubstitui ??
      opcoesDeQuemSubstitui(this.composicao(), this.substituidaId()),
  );
  protected readonly dicaDeQuemSubstitui = computed(() =>
    this.pedidoIncerto().pendente()
      ? ''
      : dicaSemQuemSubstitua(this.composicao(), this.substituidaId()),
  );
  protected readonly dicaDeQuemSeSubstitui = computed(() =>
    ehPresidencia(this.composicao(), this.substituidaId())
      ? 'Depois deste registro, registre também quem ocupa o lugar do vice.'
      : '',
  );

  constructor() {
    this.form.controls.daPortaria.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((daPortaria) => this.aplicarOrigem(daPortaria));
    effect(() => {
      if (this.aberto()) {
        this.pedidoIncerto();
        untracked(() => this.iniciar());
      }
    });
    effect(() => {
      if (this.aberto() && this.pedidoIncerto().aceitaSemDono())
        untracked(() => this.concluirRetomado());
    });
  }

  /** O texto da recusa do campo: a da API, ou a de preenchimento quando a pessoa já tentou enviar. */
  protected erroDe(campo: CampoDoFormulario): string {
    const local =
      this.conferido() && this.form.controls[campo].invalid ? this.erroLocal(campo) : '';
    return erroDoCampo(this.recusa(), campo === 'pessoa' ? 'substituta' : campo, local);
  }

  protected descartarSubstitutaQueNaoServe(): void {
    const substituta = this.form.controls.substituta;
    if (!this.quemSubstitui().some((opcao) => opcao.value === substituta.value)) {
      substituta.reset();
    }
    if (!this.podeVirDaPortaria()) this.form.controls.daPortaria.setValue(false);
  }

  private aplicarOrigem(daPortaria: boolean): void {
    const { substituta, portaria, pessoa } = this.form.controls;
    for (const campo of [portaria, pessoa]) {
      if (daPortaria) campo.enable();
      else campo.disable();
    }
    if (daPortaria) substituta.disable();
    else substituta.enable();
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async registrar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    if (!this.pedidoIncerto().retido() && this.form.invalid) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  private async enviar(): Promise<void> {
    const incerto = this.pedidoIncerto();
    const retido = incerto.retido() ?? this.prepararPedido();
    const pedido = retido.pedido;
    const local = this.local();
    const aceito = await incerto.enviar(retido, pedido, (contexto) =>
      this.api.registrarSubstituicao(local, pedido, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedidoIncerto() === incerto) this.concluirEnvio(aceito);
  }

  private prepararPedido(): RetidoDaSubstituicao {
    const { daPortaria, portaria, pessoa, ...preenchido } = this.form.getRawValue();
    const dados = daPortaria
      ? { ...preenchido, substituta: pessoa, portariaId: portaria }
      : preenchido;
    const escolhida = { value: pessoa, label: this.escolha()?.nomeDa(pessoa) ?? '' };
    return {
      pedido: pedidoDeSubstituicao(dados),
      dados,
      opcoesDeQuemSeSubstitui: this.quemSeSubstitui(),
      opcoesDeQuemSubstitui: daPortaria ? [escolhida] : this.quemSubstitui(),
    };
  }

  private concluirEnvio(aceito: boolean): void {
    this.atualizar.emit();
    if (aceito) this.concluir();
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluirRetomado(): void {
    this.atualizar.emit();
    this.concluir();
  }

  private concluir(): void {
    this.notificacoes.success('Substituição registrada');
    this.aberto.set(false);
  }

  private iniciar(): void {
    this.pedidoIncerto().reabrir(
      (retido) => this.restaurar(retido),
      () => this.limpar(),
    );
  }

  private restaurar({ dados }: RetidoDaSubstituicao): void {
    const { portariaId = '', substituta, ...resto } = dados;
    const daPortaria = portariaId !== '';
    this.form.reset();
    this.form.controls.daPortaria.setValue(daPortaria);
    this.form.patchValue({
      ...resto,
      portaria: portariaId,
      pessoa: daPortaria ? substituta : '',
      substituta: daPortaria ? '' : substituta,
    });
  }

  private limpar(): void {
    this.form.reset(this.dadosIniciais());
    this.conferido.set(false);
  }

  private erroLocal(campo: CampoDoFormulario): string {
    if (this.form.controls[campo].hasError('incompleta')) return MENSAGEM_DE_DATA_INCOMPLETA;
    return this.form.controls[campo].hasError('maxlength')
      ? textoDoLimite(LIMITE_DO_MOTIVO)
      : INFORME[campo];
  }
}
