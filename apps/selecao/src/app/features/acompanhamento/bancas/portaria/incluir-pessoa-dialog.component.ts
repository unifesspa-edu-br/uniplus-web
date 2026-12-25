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
import { ReactiveFormsModule } from '@angular/forms';
import { ProblemI18nService, SignedUploadClient } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PortariasApi,
  type ContaParaPortariaDto,
  type LocalDaPortaria,
} from '@uniplus/shared-data/selecao';
import {
  CpfInputComponent,
  DialogComponent,
  FileUploadComponent,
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

import { ConsultaDaConta, textoDaEspera } from '../consulta-da-conta';
import { EnviosDasBancas } from '../envios-das-bancas';
import { TEXTO_DA_RESPOSTA_INCERTA, TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import {
  enviarTermo,
  type DependenciasDoTermo,
  type DesfechoDoTermo,
  type TermoEnviado,
} from './envio-do-termo';
import { formularioDaPessoa } from './formulario-da-pessoa';
import { pedidoDaPessoa, recusouCom } from './inclusao-da-pessoa';
import type { RetidoDaPessoa } from './pedidos-da-portaria';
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
    CpfInputComponent,
    DialogComponent,
    FileUploadComponent,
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
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  private readonly envios = inject(EnviosDasBancas);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly dependenciasDoTermo: DependenciasDoTermo = {
    api: this.api,
    armazenamento: this.armazenamento,
    problemas: this.problemas,
  };

  protected readonly formulario = formularioDaPessoa();
  protected readonly consulta = new ConsultaDaConta<ContaParaPortariaDto>();
  protected readonly arquivo = signal<File | null>(null);
  private readonly termo = signal<TermoEnviado | null>(null);
  private readonly termoRecusado = signal<DesfechoDoTermo | null>(null);
  protected readonly enviandoTermo = signal(false);
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-incluir-pessoa-${++semente}`;
  protected readonly textos = textos;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;
  protected readonly tiposDoTermo = ['application/pdf'];

  protected readonly pedido = computed(() => this.envios.daPortaria(this.portaria()).inclusao);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly ocupado = computed(() => this.enviandoTermo() || this.envio().enviando());
  protected readonly recusa = computed(() => {
    const doTermo = this.termoRecusado();
    const recusa = doTermo !== null && 'recusa' in doTermo ? doTermo.recusa : null;
    return recusaVista(
      this.envio().recusa() ?? recusa ?? this.consulta.recusa(),
      CAMPO_DA_RECUSA,
      textos.RECUSAS_DA_PORTARIA,
    );
  });
  protected readonly complemento = computed(
    () => this.pedido().aviso() || textoDaEspera(this.consulta.espera()),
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

  protected erroDoArquivo(): string {
    const doTermo = this.termoRecusado();
    if (doTermo !== null && 'falha' in doTermo) return doTermo.falha;
    const falta = this.conferido() && this.arquivo() === null && this.termo() === null;
    return erroDoCampo(this.recusa(), 'arquivo', falta ? textos.FALTA_O_TERMO : '');
  }

  protected erroDaConferencia(): string {
    const falta = this.conferido() && !this.formulario.controls.conferi.value;
    return falta ? textos.FALTA_CONFERIR : '';
  }

  /** Outro arquivo é outro termo: o enviado e a conferência da assinatura deixam de valer. */
  protected escolherArquivo(arquivo: File | null): void {
    this.arquivo.set(arquivo);
    this.esquecerOTermo();
    this.formulario.controls.conferi.reset(false);
  }

  protected async consultar(): Promise<void> {
    const { cpf } = this.formulario.controls;
    if (this.consulta.consultando() || this.ocupado() || this.envio().incerta()) return;
    if (cpf.invalid) {
      this.conferido.set(true);
      return;
    }
    this.envio().recomecar();
    this.esquecerOTermo();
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
    const termo = conta.termoAproveitado ? null : await this.obterTermo();
    if (termo === undefined) return;
    await this.enviar({ pedido: pedidoDaPessoa(this.formulario, termo), nome: conta.nome });
  }

  private preenchida({ jaConstaNaPortaria, termoAproveitado }: ContaParaPortariaDto): boolean {
    const comTermo = this.termo() !== null || this.arquivo() !== null;
    const termoPronto = termoAproveitado || (comTermo && this.formulario.controls.conferi.value);
    return !jaConstaNaPortaria && this.formulario.valid && termoPronto;
  }

  /**
   * O termo já enviado, ou o envio do arquivo escolhido. `undefined` quando a inclusão não deve
   * seguir: o envio falhou, ou a página, a sessão ou a portaria mudou enquanto ele corria.
   */
  private async obterTermo(): Promise<TermoEnviado | undefined> {
    const arquivo = this.arquivo();
    const enviado = this.termo();
    if (enviado !== null || arquivo === null) return enviado ?? undefined;
    const pedido = this.pedido();
    this.enviandoTermo.set(true);
    this.termoRecusado.set(null);
    const desfecho = await enviarTermo(this.dependenciasDoTermo, this.portaria(), arquivo);
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return undefined;
    this.enviandoTermo.set(false);
    return this.guardarTermo(desfecho);
  }

  private guardarTermo(desfecho: DesfechoDoTermo): TermoEnviado | undefined {
    if ('termo' in desfecho) {
      this.termo.set(desfecho.termo);
      return desfecho.termo;
    }
    this.termoRecusado.set(desfecho);
    this.focarARecusa();
    return undefined;
  }

  private async enviar(retido: RetidoDaPessoa): Promise<void> {
    const pedido = this.pedido();
    const portaria = this.portaria();
    const aceito = await pedido.enviar(retido, retido.pedido, (contexto) =>
      this.api.incluirPessoa(portaria, retido.pedido, contexto),
    );
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return;
    if (aceito) this.concluir();
    else this.tratarRecusa();
  }

  private tratarRecusa(): void {
    const recusa = this.envio().recusa();
    if (recusouCom(recusa, 'termo_invalido')) this.esquecerOTermo();
    const conta = this.consulta.conta();
    if (conta?.termoAproveitado && recusouCom(recusa, 'termo_obrigatorio')) {
      this.consulta.restaurar({ ...conta, termoAproveitado: false });
    }
    if (recusa?.incerta) this.atualizar.emit();
    this.focarARecusa();
  }

  /** Pronta para a próxima pessoa: tudo limpo e o foco de volta no CPF. */
  private concluir(): void {
    this.notificacoes.success('Pessoa incluída na portaria');
    this.envio().recomecar();
    this.limpar();
    this.atualizar.emit();
    document.getElementById(`${this.idDoCorpo}-cpf`)?.focus();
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
    const conferi = termo !== undefined;
    this.formulario.setValue({ cpf, telefone, email, conferi }, { emitEvent: false });
    const termoAproveitado = !conferi;
    const conta = { nome: retido.nome, cpf, jaConstaNaPortaria: false, termoAproveitado };
    this.consulta.restaurar(conta);
    this.termo.set(termo ?? null);
  }

  private limpar(): void {
    this.formulario.reset(undefined, { emitEvent: false });
    this.esquecerAPessoa();
    this.enviandoTermo.set(false);
    this.conferido.set(false);
  }

  /** O contato, o arquivo e o termo são de uma pessoa: outro CPF não pode herdá-los. */
  private esquecerAPessoa(): void {
    const { telefone, email, conferi } = this.formulario.controls;
    telefone.reset();
    email.reset();
    conferi.reset(false);
    this.arquivo.set(null);
    this.esquecerOTermo();
    this.consulta.limpar();
  }

  private esquecerOTermo(): void {
    this.termo.set(null);
    this.termoRecusado.set(null);
  }
}
