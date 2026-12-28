import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  EnvioComDesfecho,
  recusasDoProblema,
  type DesfechoDoComando,
  type RecusaDoComando,
} from '@uniplus/shared-core/http';
import {
  JulgamentoDoRecursoApi,
  type JulgamentoDeRecursoParaABancaDto,
  type LocalDoJulgamentoDeRecurso,
  type PropostaNoJulgamento,
  type ReciboDaDevolucaoDaProposta,
  type ReciboDoEncerramentoDaVotacao,
} from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import { mensagemDaRecusa } from './mensagem-da-recusa';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';
import { textoDoVotoDaPresidencia } from '../../comum-das-bancas/voto-da-presidencia';
import {
  justificativaDoParecer,
  TAMANHO_MAXIMO_DO_TEXTO,
} from '../../comum-das-bancas/regras-do-parecer';

interface Devolucao extends PropostaNoJulgamento {
  readonly justificativa: string;
}

const MENSAGENS = {
  encerramento: ['Votação encerrada.', 'Não foi possível encerrar a votação.'],
  devolucao: ['Proposta devolvida.', 'Não foi possível devolver a proposta.'],
} as const;

@Component({
  selector: 'sel-conducao',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaDoCampoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conducao.component.html',
})
export class ConducaoComponent implements OnChanges {
  readonly identidade = input('');
  readonly julgamento = input.required<JulgamentoDeRecursoParaABancaDto | null>();
  readonly local = input.required<LocalDoJulgamentoDeRecurso>();
  readonly julgamentoId = input.required<string>();
  readonly consultando = input(false);
  readonly atualizar = output<void>();
  readonly semAcesso = output<void>();
  private readonly api = inject(JulgamentoDoRecursoApi);
  private readonly injector = inject(Injector);
  private readonly aviso = viewChild.required<ElementRef<HTMLElement>>('aviso');
  protected readonly justificativa = new FormControl('', {
    nonNullable: true,
    validators: justificativaDoParecer,
  });
  protected readonly limiteDaJustificativa = TAMANHO_MAXIMO_DO_TEXTO;
  protected readonly mensagem = signal('');
  protected readonly avisoDeMudanca = signal('');
  private readonly texto = toSignal(this.justificativa.valueChanges);
  private readonly campoAlterado = signal(false);
  temTextoNaoEnviado(): boolean {
    this.texto();
    return !!this.justificativa.value;
  }
  escritos() {
    return this.temTextoNaoEnviado()
      ? [{ titulo: 'Justificativa da devolução', linhas: [this.justificativa.value] }]
      : [];
  }
  semDesfecho(): boolean {
    return this.devolucao.semDesfecho();
  }
  protected readonly recusasDaJustificativa = computed(() => {
    const problema = this.devolucao.recusa()?.problema;
    return problema && !this.campoAlterado()
      ? recusasDoProblema(problema).deCampo.filter((r) => r.campo === 'justificativa')
      : [];
  });
  protected readonly confirmaEncerramento = signal(false);
  protected readonly confirmaDevolucao = signal(false);
  protected readonly encerramento = new EnvioComDesfecho<
    PropostaNoJulgamento,
    ReciboDoEncerramentoDaVotacao
  >({
    chamar: (proposta, contexto) => this.api.encerrar(this.local(), proposta, contexto),
    identificar: () => 'encerramento',
  });
  protected readonly devolucao = new EnvioComDesfecho<Devolucao, ReciboDaDevolucaoDaProposta>({
    chamar: (pedido, contexto) =>
      this.api.devolver(this.local(), pedido, { justificativa: pedido.justificativa }, contexto),
    identificar: () => 'devolução',
  });
  protected readonly impedimentos = computed(
    () => this.julgamento()?.minhaParticipacao.impedimentosDoEncerramento ?? [],
  );
  protected readonly motivoEncerramento = computed(() => {
    if (this.encerramento.enviando() || this.devolucao.enviando())
      return 'Aguarde o envio em andamento.';
    if (this.devolucao.semConfirmacao()) return 'Confirme o resultado da devolução.';
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    return this.impedimentos()
      .map((item) => textoDoVotoDaPresidencia(item.codigo) ?? item.mensagem)
      .join(' ');
  });
  protected readonly motivoDevolucao = computed(() => {
    if (this.encerramento.enviando() || this.devolucao.enviando())
      return 'Aguarde o envio em andamento.';
    if (this.encerramento.semConfirmacao()) return 'Confirme o resultado do encerramento.';
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (!this.devolucaoDisponivel())
      return 'A devolução não está mais disponível. Copie o texto se precisar.';
    return '';
  });
  private readonly devolucaoDisponivel = computed(() => {
    const julgamento = this.julgamento();
    return (
      !!julgamento?.minhaParticipacao.conduz &&
      !!julgamento.proposta &&
      julgamento.situacao.codigo !== 'DECIDIDO'
    );
  });
  private readonly podeEncerrar = computed(
    () => !!this.julgamento()?.minhaParticipacao.podeEncerrar && !this.motivoEncerramento(),
  );
  private readonly podeDevolver = computed(
    () => !!this.julgamento()?.minhaParticipacao.conduz && !this.motivoDevolucao(),
  );

  constructor() {
    this.justificativa.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.campoAlterado.set(true));
    this.observarMudancaDoJulgamento();
  }

  ngOnChanges(alteracoes: SimpleChanges): void {
    if (!alteracoes['identidade'] || alteracoes['identidade'].firstChange) return;
    this.justificativa.reset();
    this.campoAlterado.set(false);
    this.mensagem.set('');
    this.avisoDeMudanca.set('');
    this.confirmaEncerramento.set(false);
    this.confirmaDevolucao.set(false);
    this.encerramento.descartar();
    this.devolucao.descartar();
  }

  private observarMudancaDoJulgamento(): void {
    let anterior: JulgamentoDeRecursoParaABancaDto | null = null;
    effect(() => {
      const atual = this.julgamento();
      if (anterior && atual) {
        this.limparAvisoDeVotosInsuficientes(anterior, atual);
        const propostaMudou = anterior.proposta?.id !== atual.proposta?.id;
        if (propostaMudou || anterior.situacao.codigo !== atual.situacao.codigo)
          this.mudarProposta(propostaMudou);
      }
      if (atual) anterior = atual;
    });
  }

  private limparAvisoDeVotosInsuficientes(
    anterior: JulgamentoDeRecursoParaABancaDto,
    atual: JulgamentoDeRecursoParaABancaDto,
  ): void {
    if (
      anterior !== atual &&
      untracked(this.mensagem) ===
        textoDoVotoDaPresidencia('uniplus.selecao.banca.votos_insuficientes_para_encerrar')
    )
      this.mensagem.set('');
  }

  private mudarProposta(propostaMudou: boolean): void {
    this.encerramento.descartar();
    this.devolucao.descartar();
    this.confirmaEncerramento.set(false);
    this.confirmaDevolucao.set(false);
    if (this.justificativa.value)
      this.avisoDeMudanca.set(
        propostaMudou
          ? 'A proposta mudou. O texto abaixo foi escrito para a proposta anterior; confira antes de enviar.'
          : 'A situação mudou. Confira o texto antes de enviar.',
      );
  }

  private proposta(): PropostaNoJulgamento | null {
    const julgamento = this.julgamento();
    if (!julgamento?.proposta || julgamento.decididoPorUmaPessoa) return null;
    return { julgamentoId: this.julgamentoId(), propostaId: julgamento.proposta.id };
  }

  protected confirmarEncerramento(): void {
    if (this.proposta() && this.podeEncerrar()) this.confirmaEncerramento.set(true);
  }

  protected confirmarDevolucao(): void {
    if (!this.proposta() || !this.podeDevolver()) return;
    this.justificativa.markAsTouched();
    if (this.justificativa.valid) this.confirmaDevolucao.set(true);
  }

  protected async encerrar(): Promise<void> {
    const proposta = this.proposta();
    if (!proposta || !this.podeEncerrar()) return;
    this.mensagem.set('');
    const resultado = await this.encerramento.enviar(proposta);
    if (resultado) this.tratar(resultado, this.encerramento.recusa(), 'encerramento');
  }

  protected async devolver(): Promise<void> {
    const proposta = this.proposta();
    if (!proposta || !this.podeDevolver() || this.justificativa.invalid) return;
    this.mensagem.set('');
    this.campoAlterado.set(false);
    const pedido = this.devolucao.semConfirmacao() ?? {
      ...proposta,
      justificativa: this.justificativa.value,
    };
    const resultado = await this.devolucao.enviar(pedido);
    if (resultado === 'aceito') this.justificativa.reset();
    if (resultado) this.tratar(resultado, this.devolucao.recusa(), 'devolucao');
  }

  private tratar(
    resultado: DesfechoDoComando,
    recusa: RecusaDoComando | null,
    operacao: keyof typeof MENSAGENS,
  ): void {
    const [sucesso, padrao] = MENSAGENS[operacao];
    if (encerraAcessoAoJulgamento(recusa?.problema?.status)) this.semAcesso.emit();
    const mensagem = resultado === 'aceito' ? sucesso : mensagemDaRecusa(recusa, padrao, operacao);
    const texto = this.justificativa.value;
    this.mensagem.set(
      operacao === 'devolucao' && texto && mensagem.includes(texto) ? padrao : mensagem,
    );
    if (resultado !== 'sem-confirmacao') this.atualizar.emit();
    afterNextRender(() => this.aviso().nativeElement.focus(), { injector: this.injector });
  }
}
