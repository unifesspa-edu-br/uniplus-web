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
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ComposicaoDasBancasApi,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SelectComponent,
  SpinnerComponent,
  CampoDeDataEHoraComponent,
  MENSAGEM_DE_DATA_INCOMPLETA,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from './envios-das-bancas';
import type { RetidoDaInclusao } from './pedidos-incertos-da-composicao';
import { pedidoDeIntegrante } from './pedidos-da-composicao';
import { EscolhaDaPessoaComponent } from './portaria/escolha-da-pessoa.component';
import {
  TEXTO_DA_RESPOSTA_INCERTA,
  TEXTO_DO_ENVIO_SEM_RESPOSTA,
  TEXTO_DO_INICIO_DA_VIGENCIA,
  erroDoCampo,
  recusaVista,
} from './recusas-da-composicao';
import { OPCOES_DE_FUNCAO, OPCOES_DE_TITULARIDADE } from './rotulos-da-composicao';

const CAMPO_DA_RECUSA: Readonly<Record<string, string>> = {
  nao_se_aplica_a_analise: 'portaria',
  pessoa_nao_encontrada: 'pessoa',
  pessoa_retirada: 'pessoa',
  titular_em_banca_paralela: 'pessoa',
  termo_em_verificacao: 'pessoa',
  termo_recusado: 'pessoa',
  termo_ausente: 'pessoa',
  inicio_da_vigencia_obrigatorio: 'vigenteDe',
  vigencia_invalida: 'vigenteAte',
  funcao_incompativel: 'funcao',
  funcao_desconhecida: 'funcao',
  titularidade_desconhecida: 'titularidade',
};

const INFORME: Readonly<Record<string, string>> = {
  portaria: 'Escolha a portaria.',
  pessoa: 'Escolha a pessoa.',
  titularidade: 'Escolha a titularidade.',
  funcao: 'Escolha a função.',
  vigenteDe: TEXTO_DO_INICIO_DA_VIGENCIA,
};

type CampoDoFormulario =
  | 'portaria'
  | 'pessoa'
  | 'titularidade'
  | 'funcao'
  | 'vigenteDe'
  | 'vigenteAte';

let semente = 0;

/**
 * Inclui uma pessoa na composição da banca, em montagem: só passa a valer quando a composição for
 * confirmada. A pessoa é escolhida entre as da portaria que cobre a análise.
 */
@Component({
  selector: 'sel-incluir-integrante-dialog',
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
  /** A análise que a banca faz: é ela que a portaria precisa cobrir. */
  readonly analiseId = input.required<string>();
  readonly aberto = model(false);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);

  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = inject(EnviosDasBancas);
  protected readonly pedidoIncerto = computed(() => this.envios.daBanca(this.local()).inclusao);
  protected readonly envio = computed(() => this.pedidoIncerto().envio);
  private readonly escolha = viewChild(EscolhaDaPessoaComponent);
  protected readonly idDoCorpo = `sel-incluir-integrante-${++semente}`;
  protected readonly opcoesDeTitularidade = OPCOES_DE_TITULARIDADE;
  protected readonly opcoesDeFuncao = OPCOES_DE_FUNCAO;
  protected readonly conferido = signal(false);
  protected readonly recusa = computed(() => recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA));
  protected readonly form = new FormGroup({
    portaria: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    pessoa: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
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
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.esquecerARecusa());
    effect(() => {
      this.pedidoIncerto();
      const aberto = this.aberto();
      untracked(() => (aberto ? this.iniciar() : this.fechar()));
    });
    effect(() => {
      if (this.aberto() && this.pedidoIncerto().aceitaSemDono())
        untracked(() => this.concluirRetomado());
    });
  }

  private esquecerARecusa(): void {
    if (this.envio().recusa() && !this.envio().enviando() && !this.pedidoIncerto().retido()) {
      this.envio().recomecar();
    }
  }

  /** O texto da recusa do campo: a da API, ou a de preenchimento quando a pessoa já tentou enviar. */
  protected erroDe(campo: CampoDoFormulario): string {
    return erroDoCampo(this.recusa(), campo, this.erroDePreenchimento(campo));
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async salvar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    const retido = this.pedidoIncerto().retido() ?? this.prepararPedido();
    if (retido === null) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(retido);
  }

  private async enviar(retido: RetidoDaInclusao): Promise<void> {
    const incerto = this.pedidoIncerto();
    const local = this.local();
    const aceito = await incerto.enviar(retido, retido.pedido, (contexto) =>
      this.api.incluirIntegrante(local, retido.pedido, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedidoIncerto() === incerto) this.concluirEnvio(aceito);
  }

  /** O pedido com o que o identifica no aviso, ou `null` quando falta preencher algo. */
  private prepararPedido(): RetidoDaInclusao | null {
    if (this.form.invalid) return null;
    const { portaria, pessoa, ...dados } = this.form.getRawValue();
    return {
      pedido: pedidoDeIntegrante(pessoa, dados),
      dados,
      portariaId: portaria,
      nome: this.escolha()?.nomeDa(pessoa) ?? '',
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

  private restaurar({ dados, portariaId, pedido }: RetidoDaInclusao): void {
    this.form.reset({ ...dados, portaria: portariaId, pessoa: pedido.pessoaDaPortariaId });
  }

  private fechar(): void {
    if (!this.pedidoIncerto().retido() && !this.envio().enviando()) this.recomecar();
  }

  private recomecar(): void {
    this.form.reset();
    this.conferido.set(false);
  }

  private erroDePreenchimento(campo: CampoDoFormulario): string {
    return this.conferido() && this.form.controls[campo].invalid ? this.erroLocal(campo) : '';
  }

  private erroLocal(campo: CampoDoFormulario): string {
    return this.form.controls[campo].hasError('incompleta')
      ? MENSAGEM_DE_DATA_INCOMPLETA
      : (INFORME[campo] ?? '');
  }
}
