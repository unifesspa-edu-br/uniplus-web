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
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ComposicaoDasBancasApi,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
  type LocalDaBanca,
  type PedidoDeIntegrante,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DialogComponent,
  SelectComponent,
  SpinnerComponent,
  TextInputComponent,
} from '@uniplus/shared-ui/components';

import {
  CampoDeDataEHoraComponent,
  MENSAGEM_DE_DATA_INCOMPLETA,
} from './campo-de-data-e-hora.component';
import { EnvioDoComando } from './envio-do-comando';
import { levarOFocoARecusa } from './foco-da-recusa';
import { pedidoDeIntegrante } from './pedidos-da-composicao';
import { RecusaNoDialogoComponent } from './recusa-no-dialogo.component';
import { erroDoCampo, recusaVista } from './recusas-da-composicao';
import { LIMITE_DA_CONTA } from './situacao-da-composicao';
import { OPCOES_DE_FUNCAO, OPCOES_DE_TITULARIDADE } from './rotulos-da-composicao';

const CAMPO_DA_RECUSA: Readonly<Record<string, string>> = {
  identificacao_da_pessoa_invalida: 'contaId',
  inicio_da_vigencia_obrigatorio: 'vigenteDe',
  vigencia_invalida: 'vigenteAte',
  funcao_incompativel: 'funcao',
  funcao_desconhecida: 'funcao',
  titularidade_desconhecida: 'titularidade',
};

const INFORME: Readonly<Record<string, string>> = {
  contaId: 'Informe o identificador da conta da pessoa no Uni+.',
  nome: 'Informe o nome da pessoa, como deve aparecer na composição.',
  titularidade: 'Escolha a titularidade.',
  funcao: 'Escolha a função.',
  vigenteDe: 'Informe a data e a hora em que a designação começa a valer.',
};

type CampoDoFormulario =
  | 'contaId'
  | 'nome'
  | 'titularidade'
  | 'funcao'
  | 'vigenteDe'
  | 'vigenteAte';

let semente = 0;

/**
 * Inclui uma pessoa na composição da banca, em montagem: só passa a valer quando a composição for
 * confirmada com a portaria. A pessoa é indicada pelo identificador da conta no Uni+; a busca de
 * conta por nome ou CPF não existe na API.
 */
@Component({
  selector: 'sel-incluir-integrante-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    CampoDeDataEHoraComponent,
    DialogComponent,
    RecusaNoDialogoComponent,
    SelectComponent,
    SpinnerComponent,
    TextInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './incluir-integrante-dialog.component.html',
})
export class IncluirIntegranteDialogComponent {
  readonly local = input.required<LocalDaBanca>();
  readonly aberto = model(false);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly usuario = inject(UserContextService);

  protected readonly envio = new EnvioDoComando();
  protected readonly idDoCorpo = `sel-incluir-integrante-${++semente}`;
  protected readonly opcoesDeTitularidade = OPCOES_DE_TITULARIDADE;
  protected readonly opcoesDeFuncao = OPCOES_DE_FUNCAO;
  protected readonly limiteDaConta = LIMITE_DA_CONTA;
  protected readonly conferido = signal(false);
  protected readonly emissor = computed(() => this.usuario.user()?.emissor ?? null);
  protected readonly recusa = computed(() => recusaVista(this.envio.recusa(), CAMPO_DA_RECUSA));
  protected readonly form = new FormGroup({
    contaId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITE_DA_CONTA)],
    }),
    nome: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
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
    effect(() => {
      if (this.aberto()) untracked(() => this.recomecar());
    });
  }

  /** O texto da recusa do campo: a da API, ou a de preenchimento quando a pessoa já tentou enviar. */
  protected erroDe(campo: CampoDoFormulario): string {
    const controle = this.form.controls[campo];
    const local = this.conferido() && controle.invalid ? this.erroLocal(campo) : '';
    return erroDoCampo(this.recusa(), campo, local);
  }

  protected async salvar(): Promise<void> {
    if (this.envio.enviando()) return;
    this.conferido.set(true);
    const pedido = this.pedido();
    if (pedido === null) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    const aceito = await this.envio.enviar(pedido, (contexto) =>
      this.api.incluirIntegrante(this.local(), pedido, contexto),
    );
    this.atualizar.emit();
    if (aceito) this.concluir();
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  /** O pedido, ou `null` quando falta preencher algo ou a conta de quem designa não é conhecida. */
  private pedido(): PedidoDeIntegrante | null {
    const emissor = this.emissor();
    if (this.form.invalid || emissor === null) return null;
    return pedidoDeIntegrante(emissor, this.form.getRawValue());
  }

  private concluir(): void {
    this.notificacoes.success(
      'Pessoa incluída na composição',
      'Ela só passa a valer depois da confirmação com a portaria.',
    );
    this.aberto.set(false);
  }

  private recomecar(): void {
    this.form.reset();
    this.conferido.set(false);
    this.envio.recomecar();
  }

  private erroLocal(campo: CampoDoFormulario): string {
    const controle = this.form.get(campo);
    if (controle?.hasError('incompleta')) return MENSAGEM_DE_DATA_INCOMPLETA;
    if (controle?.hasError('maxlength')) return `Use até ${LIMITE_DA_CONTA} caracteres.`;
    return INFORME[campo] ?? '';
  }
}
