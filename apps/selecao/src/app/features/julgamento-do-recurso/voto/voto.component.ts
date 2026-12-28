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
  viewChild,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  JulgamentoDoRecursoApi,
  type JulgamentoDeRecursoParaABancaDto,
  type LocalDoJulgamentoDeRecurso,
  type PedidoDeVotoNoJulgamento,
  type ReciboDoVotoNoJulgamento,
} from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';
import { mensagemDaRecusa } from '../conducao/mensagem-da-recusa';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';
import { quantoFaltaParaEncerrar } from '../../comum-das-bancas/quanto-falta-para-encerrar';

interface VotoAEnviar extends PedidoDeVotoNoJulgamento {
  readonly propostaId: string;
  readonly julgamentoId: string;
}

@Component({
  selector: 'sel-voto',
  standalone: true,
  imports: [ConfirmDialogComponent, IndisponivelPeloMotivoDirective, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './voto.component.html',
})
export class VotoComponent implements OnChanges {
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
  protected readonly campo = new FormControl<PedidoDeVotoNoJulgamento['sentido'] | null>(null);
  protected readonly escolha = toSignal(this.campo.valueChanges, { initialValue: null });
  protected readonly mensagem = signal('');
  protected readonly quantoFaltaParaEncerrar = quantoFaltaParaEncerrar;
  protected readonly confirmando = signal(false);
  protected readonly envio = new EnvioComDesfecho<VotoAEnviar, ReciboDoVotoNoJulgamento>({
    chamar: (voto, contexto) =>
      this.api.votar(this.local(), voto, { sentido: voto.sentido }, contexto),
    identificar: () => 'voto',
  });
  protected readonly motivo = computed(() => {
    if (this.envio.enviando()) return 'Aguarde o envio do voto.';
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (!this.escolha()) return 'Escolha o sentido do voto.';
    return '';
  });
  private readonly votoEscolhido = computed<VotoAEnviar | null>(() => {
    const propostaId = this.julgamento()?.proposta?.id;
    const sentido = this.escolha();
    if (!propostaId || !sentido || !this.julgamento()?.minhaParticipacao.podeVotar) return null;
    return { propostaId, julgamentoId: this.julgamentoId(), sentido };
  });

  constructor() {
    this.observarProposta();
    this.observarSituacao();
  }

  ngOnChanges(alteracoes: SimpleChanges): void {
    if (!alteracoes['identidade'] || alteracoes['identidade'].firstChange) return;
    this.campo.reset();
    this.mensagem.set('');
    this.confirmando.set(false);
    this.envio.descartar();
  }

  private observarProposta(): void {
    let propostaAnterior: string | undefined;
    effect(() => {
      const julgamento = this.julgamento();
      const proposta = julgamento?.proposta?.id;
      if (julgamento && propostaAnterior && propostaAnterior !== proposta) {
        if (this.campo.value) this.mensagem.set('A proposta mudou. Escolha o voto de novo.');
        this.campo.reset();
        this.envio.descartar();
        this.confirmando.set(false);
      }
      if (julgamento) propostaAnterior = proposta;
    });
  }

  private observarSituacao(): void {
    let situacaoAnterior: string | undefined;
    effect(() => {
      const situacao = this.julgamento()?.situacao?.codigo;
      if (situacaoAnterior && situacao && situacaoAnterior !== situacao)
        this.confirmando.set(false);
      if (situacao) situacaoAnterior = situacao;
    });
  }

  protected confirmar(): void {
    if (!this.motivo() && this.julgamento()?.minhaParticipacao.podeVotar)
      this.confirmando.set(true);
  }

  protected async enviar(): Promise<void> {
    const voto = this.votoEscolhido();
    if (this.motivo() || !voto) return;
    this.mensagem.set('');
    const resultado = await this.envio.enviar(voto);
    if (resultado) this.tratar(resultado);
  }

  private tratar(resultado: string): void {
    const problema = this.envio.recusa()?.problema;
    if (encerraAcessoAoJulgamento(problema?.status)) this.semAcesso.emit();
    if (resultado === 'aceito') this.mensagem.set('Voto registrado.');
    else
      this.mensagem.set(
        mensagemDaRecusa(this.envio.recusa(), 'Não foi possível registrar o voto.'),
      );
    if (resultado !== 'sem-confirmacao') this.atualizar.emit();
    afterNextRender(() => this.aviso().nativeElement.focus(), { injector: this.injector });
  }
}
