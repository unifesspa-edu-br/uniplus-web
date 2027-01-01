import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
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
import { tap } from 'rxjs';
import { ReactiveFormsModule } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PortariasApi,
  type ContaParaPortariaDto,
  type LocalDaPortaria,
} from '@uniplus/shared-data/selecao';
import {
  CpfInputComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  TextInputComponent,
  ValorEmConsultaComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { formatCpfProgressive } from '@uniplus/shared-utils';

import { ConsultaDaConta, esperaDoLimite, textoDaEspera } from '../consulta-da-conta';
import { EnviosDasBancas } from '../envios-das-bancas';
import { TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import { CampoDoTermoComponent } from './campo-do-termo.component';
import type { TermoEnviado } from './envio-do-termo';
import { formularioDaPessoa } from './formulario-da-pessoa';
import { pedidoDaPessoa, pedeReleitura, recusouCom } from './inclusao-da-pessoa';
import type { RetidoDaPessoa } from './pedidos-da-portaria';
import { termoAssinado } from './termo-assinado';
import * as textos from './textos-da-portaria';

const CAMPO_DA_RECUSA = {
  'uniplus.cpf.vazio': 'cpf',
  'uniplus.cpf.invalido': 'cpf',
  conta_nao_encontrada: 'cpf',
  pessoa_sem_conta: 'cpf',
  conta_sem_email_institucional: 'cpf',
  pessoa_ja_consta: 'cpf',
  telefone_invalido: 'telefone',
  email_de_contato_invalido: 'email',
  termo_obrigatorio: 'arquivo',
  termo_invalido: 'arquivo',
};

let semente = 0;

/**
 * Inclui uma pessoa na portaria, achada pelo CPF, com o contato e o termo assinado. O CPF fica só
 * em memória: some ao fechar, a não ser que o envio esteja em curso ou sem resposta.
 */
@Component({
  selector: 'sel-incluir-pessoa-dialog',
  imports: [
    CampoDoTermoComponent,
    CpfInputComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextInputComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './incluir-pessoa-dialog.component.html',
  styleUrl: './portarias.css',
})
export class IncluirPessoaDialogComponent {
  readonly portaria = input.required<LocalDaPortaria>();
  readonly numeroDaPortaria = input.required<string>();
  readonly aberto = model(false);
  readonly atualizar = output<void>();

  private readonly api = inject(PortariasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly envios = inject(EnviosDasBancas);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  /** Segundos que o servidor mandou esperar quando o limite de consultas recusou a inclusão. */
  private readonly esperaDaInclusao = signal<number | null>(null);

  protected readonly formulario = formularioDaPessoa();
  protected readonly consulta = new ConsultaDaConta<ContaParaPortariaDto>();
  protected readonly termo = termoAssinado();
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-incluir-pessoa-${++semente}`;
  protected readonly textos = textos;
  protected readonly textoIncerto = computed(() =>
    textos.textoDaRespostaIncerta(this.recusaDaTela(), this.termo.recusa()),
  );
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;

  protected readonly pedido = computed(() => this.envios.daPortaria(this.portaria()).inclusao);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly ocupado = computed(() => this.termo.enviando() || this.envio().enviando());
  private readonly recusaDaTela = computed(
    () => this.envio().recusa() ?? this.termo.recusa() ?? this.consulta.recusa(),
  );
  protected readonly recusa = computed(() =>
    recusaVista(this.recusaDaTela(), CAMPO_DA_RECUSA, textos.RECUSAS_DA_PORTARIA),
  );
  protected readonly complemento = computed(
    () => this.pedido().aviso() || textoDaEspera(this.consulta.espera() ?? this.esperaDaInclusao()),
  );
  protected readonly cpfDaConta = computed(() =>
    formatCpfProgressive(this.consulta.conta()?.cpf ?? ''),
  );

  constructor() {
    this.formulario.controls.cpf.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.esquecerAPessoa());
    effect(() => {
      const aberto = this.aberto();
      this.portaria();
      untracked(() => (aberto ? this.iniciar() : this.limpar()));
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erroDoCpf(): string {
    const invalido = this.conferido() && this.formulario.controls.cpf.invalid;
    const conta = this.consulta.conta();
    if (conta?.jaConstaNaPortaria) return textos.PESSOA_JA_CONSTA;
    const falta = this.conferido() && conta === null ? textos.FALTA_CONSULTAR : '';
    return erroDoCampo(this.recusa(), 'cpf', invalido ? textos.FALTA_O_CPF : falta);
  }

  protected erroDoContato(campo: 'telefone' | 'email'): string {
    const invalido = this.conferido() && this.formulario.controls[campo].invalid;
    const texto = campo === 'telefone' ? textos.FALTA_O_TELEFONE : textos.FALTA_O_EMAIL;
    return erroDoCampo(this.recusa(), campo, invalido ? texto : '');
  }

  protected async consultar(): Promise<void> {
    const { cpf } = this.formulario.controls;
    if (this.consulta.consultando() || this.ocupado() || this.envio().incerta()) return;
    if (cpf.invalid) {
      this.conferido.set(true);
      return;
    }
    this.envio().recomecar();
    this.termo.esquecerEnvio();
    await this.consulta.consultar((contexto) =>
      this.api.consultarConta(this.portaria(), cpf.value, contexto),
    );
    if (!this.destroyRef.destroyed && this.consulta.recusa() !== null) this.focarARecusa();
  }

  protected cancelar(): void {
    if (!this.ocupado()) this.aberto.set(false);
  }

  protected async incluir(): Promise<void> {
    if (this.ocupado() || this.consulta.consultando()) return;
    const retido = this.pedido().retido();
    if (retido !== null) return this.enviar(retido);
    this.conferido.set(true);
    const conta = this.consulta.conta();
    if (conta === null || !this.preenchida(conta)) return this.focarARecusa();
    this.esquecerRecusasDaTentativaAnterior();
    const termo = conta.termoAproveitado ? null : await this.enviarArquivo();
    if (termo === undefined) return;
    await this.enviar({ pedido: pedidoDaPessoa(this.formulario, termo), nome: conta.nome });
  }

  private esquecerRecusasDaTentativaAnterior(): void {
    if (this.pedido().retido() !== null) return;
    this.envio().recomecar();
    this.termo.esquecerRecusa();
  }

  private preenchida({ jaConstaNaPortaria, termoAproveitado }: ContaParaPortariaDto): boolean {
    const termoPronto = termoAproveitado || this.termo.pronto();
    return !jaConstaNaPortaria && this.formulario.valid && termoPronto;
  }

  private async enviarArquivo(): Promise<TermoEnviado | undefined> {
    const pedido = this.pedido();
    const aindaVale = () => !this.destroyRef.destroyed && this.pedido() === pedido;
    const termo = await this.termo.obter(this.portaria(), aindaVale);
    if (termo === undefined && aindaVale()) this.focarARecusa();
    return termo;
  }

  private async enviar(retido: RetidoDaPessoa): Promise<void> {
    const pedido = this.pedido();
    const portaria = this.portaria();
    this.esperaDaInclusao.set(null);
    const aceito = await pedido.enviar(retido, retido.pedido, (contexto) =>
      this.api
        .incluirPessoa(portaria, retido.pedido, contexto)
        .pipe(tap((resposta) => this.esperaDaInclusao.set(esperaDoLimite(resposta)))),
    );
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return;
    if (aceito) this.concluir();
    else this.tratarRecusa();
  }

  private tratarRecusa(): void {
    const recusa = this.envio().recusa();
    if (recusouCom(recusa, 'termo_invalido')) this.termo.esquecerEnvio();
    const conta = this.consulta.conta();
    if (conta?.termoAproveitado && recusouCom(recusa, 'termo_obrigatorio')) {
      this.consulta.restaurar({ ...conta, termoAproveitado: false });
    }
    if (pedeReleitura(recusa)) this.atualizar.emit();
    this.focarARecusa();
  }

  /** Pronta para a próxima pessoa: tudo limpo e o foco de volta no CPF. */
  private concluir(): void {
    this.notificacoes.success('Pessoa incluída na portaria');
    this.envio().recomecar();
    this.limpar();
    this.atualizar.emit();
    afterNextRender(() => document.getElementById(`${this.idDoCorpo}-cpf`)?.focus(), {
      injector: this.injector,
    });
  }

  private focarARecusa(): void {
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    const pedido = this.pedido();
    pedido.reabrir(
      () => this.restaurar(pedido.pendente()),
      () => this.limpar(),
    );
  }

  private restaurar(retido: RetidoDaPessoa | null): void {
    if (retido === null) return;
    const { cpf, telefone, email, termo } = retido.pedido;
    this.formulario.setValue({ cpf, telefone, email }, { emitEvent: false });
    const termoAproveitado = termo === null;
    const conta = { nome: retido.nome, cpf, jaConstaNaPortaria: false, termoAproveitado };
    this.consulta.restaurar(conta);
    this.termo.restaurar(termo ?? undefined);
  }

  private limpar(): void {
    this.formulario.reset(undefined, { emitEvent: false });
    this.esquecerAPessoa();
    this.conferido.set(false);
  }

  /** O contato, o arquivo e o termo são de uma pessoa: outro CPF não pode herdá-los. */
  private esquecerAPessoa(): void {
    const { telefone, email } = this.formulario.controls;
    telefone.reset();
    email.reset();
    this.termo.limpar();
    this.consulta.limpar();
    this.esperaDaInclusao.set(null);
  }
}
