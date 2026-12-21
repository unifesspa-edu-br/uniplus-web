import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  DestroyRef,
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
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';
import { AceitesPendentes, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { isValidCpf } from '@uniplus/shared-data/utils';
import {
  ComposicaoDasBancasApi,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
  type LocalDaBanca,
  type PedidoDeIntegrante,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  CpfInputComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SelectComponent,
  SpinnerComponent,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';
import { formatCpfProgressive } from '@uniplus/shared-utils';

import {
  CampoDeDataEHoraComponent,
  MENSAGEM_DE_DATA_INCOMPLETA,
} from './campo-de-data-e-hora.component';
import { ConsultaDaConta, textoDaEspera } from './consulta-da-conta';
import { EnviosDasBancas } from './envios-das-bancas';
import type { RetidoDaInclusao } from './pedidos-incertos-da-composicao';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { pedidoDeIntegrante } from './pedidos-da-composicao';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import {
  TEXTO_DA_RESPOSTA_INCERTA,
  TEXTO_DO_ENVIO_SEM_RESPOSTA,
  TEXTO_DO_INICIO_DA_VIGENCIA,
  erroDoCampo,
  recusaVista,
} from './recusas-da-composicao';
import { OPCOES_DE_FUNCAO, OPCOES_DE_TITULARIDADE } from './rotulos-da-composicao';

const CAMPO_DA_RECUSA: Readonly<Record<string, string>> = {
  'uniplus.cpf.vazio': 'cpf',
  'uniplus.cpf.invalido': 'cpf',
  conta_nao_encontrada: 'cpf',
  identificacao_da_pessoa_invalida: 'cpf',
  inicio_da_vigencia_obrigatorio: 'vigenteDe',
  vigencia_invalida: 'vigenteAte',
  funcao_incompativel: 'funcao',
  funcao_desconhecida: 'funcao',
  titularidade_desconhecida: 'titularidade',
};

const INFORME: Readonly<Record<string, string>> = {
  cpf: 'Informe o CPF da pessoa.',
  titularidade: 'Escolha a titularidade.',
  funcao: 'Escolha a função.',
  vigenteDe: TEXTO_DO_INICIO_DA_VIGENCIA,
};

const TEXTO_DO_CPF_INVALIDO = 'Informe um CPF válido.';
const TEXTO_DE_CONSULTAR_ANTES = 'Consulte a conta pelo CPF antes de incluir.';

type CampoDoFormulario = 'cpf' | 'titularidade' | 'funcao' | 'vigenteDe' | 'vigenteAte';

let semente = 0;

/** Recusa o CPF preenchido cujos dígitos verificadores não conferem; o vazio é da obrigatoriedade. */
function cpfComDigitosValidos(controle: AbstractControl<string>): ValidationErrors | null {
  return controle.value === '' || isValidCpf(controle.value) ? null : { cpfInvalido: true };
}

/**
 * Inclui uma pessoa na composição da banca, em montagem: só passa a valer quando a composição for
 * confirmada com a portaria. A pessoa é achada pelo CPF: a consulta devolve a conta, de onde vêm o
 * identificador e o nome da designação. O CPF fica só no formulário, na memória do diálogo.
 */
@Component({
  selector: 'sel-incluir-integrante-dialog',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    AlertComponent,
    CampoDeDataEHoraComponent,
    CpfInputComponent,
    DialogComponent,
    RecusaNoDialogoComponent,
    SelectComponent,
    SpinnerComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './incluir-integrante-dialog.component.html',
  styleUrl: './incluir-integrante-dialog.component.css',
})
export class IncluirIntegranteDialogComponent {
  protected readonly fraseDaOperacao = 'Aguarde a inclusão da pessoa na composição terminar.';
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;

  readonly local = input.required<LocalDaBanca>();
  readonly aberto = model(false);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly usuario = inject(UserContextService);
  private readonly aceites = inject(AceitesPendentes);

  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = inject(EnviosDasBancas);
  protected readonly pedidoIncerto = computed(() => this.envios.daBanca(this.local()).inclusao);
  protected readonly envio = computed(() => this.pedidoIncerto().envio);
  protected readonly consulta = new ConsultaDaConta(() => this.aceites.solicitar());
  protected readonly idDoCorpo = `sel-incluir-integrante-${++semente}`;
  protected readonly opcoesDeTitularidade = OPCOES_DE_TITULARIDADE;
  protected readonly opcoesDeFuncao = OPCOES_DE_FUNCAO;
  protected readonly conferido = signal(false);
  protected readonly cpfConferido = signal(false);
  protected readonly emissor = computed(() => this.usuario.user()?.emissor ?? null);
  protected readonly recusa = computed(() =>
    recusaVista(this.consulta.recusa() ?? this.envio().recusa(), CAMPO_DA_RECUSA),
  );
  protected readonly esperaDita = computed(() => textoDaEspera(this.consulta.espera()));
  protected readonly cpfDaConta = computed(() => formatCpfProgressive(this.consulta.conta()?.cpf));
  protected readonly ocupado = computed(
    () => this.envio().enviando() || this.consulta.consultando(),
  );
  protected readonly anuncio = computed(() => this.textoDoAnuncio());
  protected readonly form = new FormGroup({
    cpf: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, cpfComDigitosValidos],
    }),
    titularidade: new FormControl<TitularidadeNaBancaCodigo | ''>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    funcao: new FormControl<FuncaoNaBancaCodigo | ''>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    vigenteDe: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    vigenteAte: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.consulta.limpar());
    effect(() => {
      this.pedidoIncerto();
      const aberto = this.aberto();
      untracked(() => (aberto ? this.iniciar() : this.fechar()));
    });
    effect(() => {
      if (this.aberto() && this.pedidoIncerto().aceitaSemDono())
        untracked(() => this.concluirRetomado());
    });
    this.form.controls.cpf.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.consulta.limpar());
  }

  /** O texto da recusa do campo: a da API, ou a de preenchimento quando a pessoa já tentou enviar. */
  protected erroDe(campo: CampoDoFormulario): string {
    return erroDoCampo(this.recusa(), campo, this.erroDePreenchimento(campo));
  }

  /** Procura a conta da pessoa pelo CPF; a conta achada é a única origem do identificador e do nome. */
  protected async consultar(): Promise<void> {
    if (this.ocupado() || this.pedidoIncerto().retido()) return;
    this.cpfConferido.set(true);
    const cpf = this.form.controls.cpf;
    if (cpf.invalid) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    this.envio().recomecar();
    const respostaValia = await this.consulta.consultar((contexto) =>
      this.api.consultarContaPeloCpf(this.local(), { cpf: cpf.value }, contexto),
    );
    if (!this.destroyRef.destroyed && respostaValia && this.consulta.recusa() !== null)
      levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async salvar(): Promise<void> {
    if (this.envio().enviando() || this.consulta.consultando()) return;
    this.conferido.set(true);
    const pedido = this.pedidoIncerto().retido()?.pedido ?? this.pedido();
    if (pedido === null) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(pedido);
  }

  private async enviar(pedido: PedidoDeIntegrante): Promise<void> {
    const incerto = this.pedidoIncerto();
    const conta = this.consulta.conta();
    const retido = incerto.retido();
    const aReter = retido ?? (conta ? { pedido, dados: this.dados(), conta } : null);
    if (!aReter) return;
    const local = this.local();
    const aceito = await incerto.enviar(aReter, pedido, (contexto) =>
      this.api.incluirIntegrante(local, pedido, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedidoIncerto() === incerto) this.concluirEnvio(aceito);
  }

  private dados() {
    const { titularidade, funcao, vigenteDe, vigenteAte } = this.form.getRawValue();
    return { titularidade, funcao, vigenteDe, vigenteAte };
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

  /**
   * O pedido, ou `null` quando falta preencher algo, falta consultar a conta ou a conta de quem
   * designa não é conhecida.
   */
  private pedido(): PedidoDeIntegrante | null {
    const emissor = this.emissor();
    const conta = this.consulta.conta();
    if (this.form.invalid || emissor === null || conta === null) return null;
    return pedidoDeIntegrante(emissor, conta, this.form.getRawValue());
  }

  private textoDoAnuncio(): string {
    if (this.consulta.consultando()) return 'Consultando a conta…';
    const conta = this.consulta.conta();
    return conta === null ? '' : `Conta encontrada: ${conta.nomeParaExibicao}`;
  }

  private concluir(): void {
    this.notificacoes.success(
      'Pessoa incluída na composição',
      'Ela só passa a valer depois da confirmação com a portaria.',
    );
    this.aberto.set(false);
  }

  private iniciar(): void {
    this.pedidoIncerto().reabrir(
      (retido) => this.restaurar(retido),
      () => this.recomecar(),
    );
  }

  private restaurar(retido: RetidoDaInclusao): void {
    this.form.reset({ ...retido.dados, cpf: retido.conta.cpf });
    this.consulta.restaurar(retido.conta);
  }

  private fechar(): void {
    if (!this.pedidoIncerto().retido() && !this.envio().enviando()) this.recomecar();
  }

  private recomecar(): void {
    this.form.reset();
    this.conferido.set(false);
    this.cpfConferido.set(false);
  }

  private erroDePreenchimento(campo: CampoDoFormulario): string {
    if (campo === 'cpf') return this.erroDoCpf();
    return this.conferido() && this.form.controls[campo].invalid ? this.erroLocal(campo) : '';
  }

  private erroDoCpf(): string {
    if (this.form.controls.cpf.invalid) {
      return this.cpfConferido() || this.conferido() ? this.erroLocal('cpf') : '';
    }
    return this.conferido() && this.consulta.conta() === null ? TEXTO_DE_CONSULTAR_ANTES : '';
  }

  private erroLocal(campo: CampoDoFormulario): string {
    const controle = this.form.get(campo);
    if (controle?.hasError('incompleta')) return MENSAGEM_DE_DATA_INCOMPLETA;
    if (controle?.hasError('cpfInvalido')) return TEXTO_DO_CPF_INVALIDO;
    return INFORME[campo] ?? '';
  }
}
