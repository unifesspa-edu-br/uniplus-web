import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EnvioComDesfecho,
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
  type RecusaDoComando,
} from '@uniplus/shared-core/http';
import {
  JulgamentoDoRecursoApi,
  SELECAO_BASE_PATH,
  pessoasQuePodemReceberORecursoRequest,
  type JulgamentoDeRecursoParaABancaDto,
  type LocalDoJulgamentoDeRecurso,
  type PedidoDeAtribuicaoDoRecurso,
  type PessoaQuePodeReceberORecurso,
  type ReciboDaAssuncaoDoRecurso,
  type ReciboDaAtribuicaoDoRecurso,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  SelectComponent,
  TextareaComponent,
  FalhaDeLeituraComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';
import { erroDaJustificativa } from '../../comum-das-bancas/justificativa';
import { mensagemDaRecusa } from '../conducao/mensagem-da-recusa';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';

@Component({
  selector: 'sel-atribuicao-do-recurso',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    SelectComponent,
    TextareaComponent,
    FalhaDeLeituraComponent,
    ValorEmConsultaComponent,
    IndisponivelPeloMotivoDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './atribuicao.component.html',
})
export class AtribuicaoDoRecursoComponent implements OnChanges {
  readonly julgamento = input<JulgamentoDeRecursoParaABancaDto | null>(null);
  readonly local = input.required<LocalDoJulgamentoDeRecurso>();
  readonly julgamentoId = input.required<string>();
  readonly podePresidir = input(false);
  readonly consultando = input(false);
  readonly atualizar = output<string>();
  readonly semAcesso = output<void>();
  private readonly api = inject(JulgamentoDoRecursoApi);
  private readonly injector = inject(Injector);
  private readonly base = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  protected readonly aberto = signal(false);
  protected readonly tentou = signal(false);
  protected readonly mensagem = signal('');
  protected readonly erroDestino = signal('');
  protected readonly nomeDoDestinoEnviado = signal('');
  protected readonly destino = new FormControl('', { nonNullable: true });
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  private readonly temEscolhaOuJustificativa = signal(false);
  private readonly vista = signal<string | null>(null);
  private readonly aguardaAtualizacao = signal(false);
  private readonly pessoas = useApiResource<readonly PessoaQuePodeReceberORecurso[]>(() =>
    this.aberto()
      ? pessoasQuePodemReceberORecursoRequest(this.base, this.local(), this.julgamentoId())
      : undefined,
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => textoDaFalhaDaLeitura(this.pessoas, this.problemI18n)),
    pendente: this.pessoas.isLoading,
    recarregar: () => this.pessoas.reload(),
    destino: () => document.getElementById('pessoa-que-recebe'),
  });
  protected readonly opcoes = computed(() =>
    (this.pessoas.data() ?? []).map((pessoa) => ({
      value: pessoa.designacaoId,
      label: pessoa.nome?.trim() || pessoa.funcao.rotulo,
    })),
  );
  protected readonly assumindo = new EnvioComDesfecho<string, ReciboDaAssuncaoDoRecurso>({
    chamar: (id, contexto) => this.api.assumir(this.local(), id, contexto),
    identificar: () => 'assunção',
  });
  protected readonly passando = new EnvioComDesfecho<
    PedidoDeAtribuicaoDoRecurso,
    ReciboDaAtribuicaoDoRecurso
  >({
    chamar: (pedido, contexto) =>
      this.api.atribuir(this.local(), this.julgamentoId(), pedido, contexto),
    identificar: () => 'atribuição',
  });

  constructor() {
    this.acompanharCampos();
    effect(() => {
      const julgamento = this.julgamento();
      if (this.aguardaAtualizacao() && !this.consultando() && julgamento)
        untracked(() => {
          this.vista.set(julgamento.atribuicao?.id ?? null);
          this.aguardaAtualizacao.set(false);
        });
    });
  }

  private acompanharCampos(): void {
    this.destino.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.erroDestino.set('');
      this.atualizarTextoNaoEnviado();
    });
    this.justificativa.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.atualizarTextoNaoEnviado());
  }

  ngOnChanges(alteracoes: SimpleChanges): void {
    if (!alteracoes['julgamentoId']) return;
    this.limparAtribuicao();
    this.mensagem.set('');
    this.erroDestino.set('');
    this.nomeDoDestinoEnviado.set('');
    this.tentou.set(false);
    this.vista.set(null);
    this.aguardaAtualizacao.set(false);
    this.assumindo.descartar();
    this.passando.descartar();
  }

  temTextoNaoEnviado(): boolean {
    return this.temEscolhaOuJustificativa();
  }

  dialogoAberto(): boolean {
    return this.aberto();
  }

  private atualizarTextoNaoEnviado(): void {
    this.temEscolhaOuJustificativa.set(!!(this.destino.value || this.justificativa.value.trim()));
  }

  protected motivoAssumir(): string {
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (this.assumindo.enviando() || this.passando.enviando()) return 'Aguarde o envio terminar.';
    if (this.passando.semConfirmacao())
      return 'Confirme o resultado da atribuição antes de assumir.';
    return '';
  }

  protected motivoAbrir(): string {
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (this.assumindo.enviando()) return 'Aguarde o envio terminar.';
    if (this.assumindo.semConfirmacao())
      return 'Confirme o resultado da assunção antes de atribuir.';
    return '';
  }

  protected motivoPassar(): string {
    if (this.passando.enviando()) return 'Aguarde a atribuição terminar.';
    if (this.consultando() || this.aguardaAtualizacao())
      return 'Aguarde a atualização do julgamento.';
    return '';
  }

  protected abrir(): void {
    if (this.motivoAbrir()) return;
    this.vista.set(this.julgamento()?.atribuicao?.id ?? null);
    this.mensagem.set('');
    this.erroDestino.set('');
    this.tentou.set(false);
    this.aberto.set(true);
  }

  protected async assumir(): Promise<void> {
    if (!this.podeAssumir()) return;
    const resultado = await this.assumindo.enviar(this.julgamentoId());
    if (!resultado) return;
    const recusa = this.assumindo.recusa();
    const texto =
      resultado === 'aceito'
        ? 'Recurso assumido.'
        : mensagemDaRecusa(recusa, 'Não foi possível assumir o recurso.');
    this.avisarAcessoEncerrado(recusa);
    if (resultado === 'sem-confirmacao') this.mensagem.set(texto);
    else this.atualizar.emit(texto);
  }

  private podeAssumir(): boolean {
    return !!this.julgamento()?.atribuicao?.podeAssumir && !this.motivoAssumir();
  }

  protected async passar(): Promise<void> {
    if (this.motivoPassar() || !this.podePresidir()) return;
    this.tentou.set(true);
    const pendente = this.passando.semConfirmacao();
    const pedido = pendente ?? this.pedidoPreenchido();
    if (!pedido) return;
    if (!pendente)
      this.nomeDoDestinoEnviado.set(
        this.opcoes().find((opcao) => opcao.value === pedido.designacaoId)?.label ??
          'Pessoa escolhida',
      );
    const resultado = await this.passando.enviar(pedido);
    if (resultado) this.concluir(resultado);
  }

  private pedidoPreenchido(): PedidoDeAtribuicaoDoRecurso | null {
    if (!this.opcoes().some((opcao) => opcao.value === this.destino.value)) return null;
    if (erroDaJustificativa(this.justificativa.value)) return null;
    return {
      designacaoId: this.destino.value,
      atribuicaoVistaId: this.vista(),
      justificativa: this.justificativa.value.trim(),
    };
  }

  private concluir(resultado: 'aceito' | 'recusado' | 'sem-confirmacao'): void {
    const recusa = this.passando.recusa();
    const codigo = recusa?.problema?.code;
    const texto =
      resultado === 'aceito'
        ? 'Recurso atribuído.'
        : mensagemDaRecusa(recusa, 'Não foi possível atribuir o recurso.');
    if (resultado === 'aceito') this.limparAtribuicao();
    if (this.recusaDoDestino(recusa, texto)) return;
    if (codigo === 'uniplus.selecao.recurso.atribuicao_mudou') this.aguardaAtualizacao.set(true);
    this.avisarAcessoEncerrado(recusa);
    this.mensagem.set(texto);
    if (resultado === 'sem-confirmacao') return;
    else this.atualizar.emit(texto);
  }

  private recusaDoDestino(recusa: RecusaDoComando | null, texto: string): boolean {
    const codigo = 'uniplus.selecao.avaliacao.destino_indisponivel';
    const erro = recusa?.problema?.errors?.find((item) => item.code === codigo);
    if (!erro && recusa?.problema?.code !== codigo) return false;
    const mensagem = erro ? erro.message : texto;
    this.erroDestino.set(mensagem);
    this.mensagem.set(mensagem);
    this.pessoas.reload();
    afterNextRender(() => document.getElementById('aviso-da-atribuicao-dialogo')?.focus(), {
      injector: this.injector,
    });
    return true;
  }

  private avisarAcessoEncerrado(recusa: RecusaDoComando | null): void {
    if (encerraAcessoAoJulgamento(recusa?.problema?.status)) this.semAcesso.emit();
  }

  private limparAtribuicao(): void {
    this.aberto.set(false);
    this.justificativa.reset();
    this.destino.reset();
  }

  protected erroDaJustificativa(): string {
    return this.tentou() ? erroDaJustificativa(this.justificativa.value) : '';
  }
  protected pessoasCarregando(): boolean {
    return this.pessoas.isLoading();
  }
}
