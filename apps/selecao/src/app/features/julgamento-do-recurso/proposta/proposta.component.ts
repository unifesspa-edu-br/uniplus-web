import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  JulgamentoDoRecursoApi,
  type JulgamentoDeRecursoParaABancaDto,
  type LocalDoJulgamentoDeRecurso,
  type ReciboDaPropostaDoJulgamento,
} from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';
import { mensagemDaRecusa } from '../conducao/mensagem-da-recusa';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';

@Component({
  selector: 'sel-proposta',
  standalone: true,
  imports: [DatePipe, IndisponivelPeloMotivoDirective, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proposta.component.html',
})
export class PropostaComponent implements OnChanges {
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
  protected readonly mensagem = signal('');
  protected readonly confirmando = signal(false);
  protected readonly envio = new EnvioComDesfecho<string, ReciboDaPropostaDoJulgamento>({
    chamar: (id, contexto) => this.api.propor(this.local(), id, contexto),
    identificar: () => 'proposta',
  });
  protected readonly outrasRecusas = computed(() => this.envio.recusa()?.problema?.errors ?? []);
  protected readonly motivo = computed(() => {
    if (this.envio.enviando()) return 'Aguarde o envio da proposta.';
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (this.julgamento()?.situacao.codigo !== 'PRONTO_PARA_JULGAR')
      return 'O julgamento ainda não está pronto para receber proposta.';
    return '';
  });

  ngOnChanges(alteracoes: SimpleChanges): void {
    if (alteracoes['identidade'] || alteracoes['julgamentoId']) {
      this.envio.descartar();
      this.mensagem.set('');
      this.confirmando.set(false);
    }
    this.observarJulgamento(alteracoes);
  }

  private observarJulgamento(alteracoes: SimpleChanges): void {
    const mudanca = alteracoes['julgamento'];
    const anterior = mudanca?.previousValue as JulgamentoDeRecursoParaABancaDto | null;
    const atual = this.julgamento();
    if (
      anterior &&
      atual &&
      (anterior.proposta?.id !== atual.proposta?.id ||
        anterior.situacao.codigo !== atual.situacao.codigo)
    )
      this.confirmando.set(false);
  }

  protected registrar(): void {
    if (this.motivo()) return;
    if (this.julgamento()?.proposta && !this.envio.semConfirmacao()) this.confirmando.set(true);
    else void this.enviar();
  }

  protected async enviar(): Promise<void> {
    if (this.motivo()) return;
    this.mensagem.set('');
    const resultado = await this.envio.enviar(this.julgamentoId());
    if (!resultado) return;
    this.tratar(resultado);
  }

  private tratar(resultado: string): void {
    const recusa = this.envio.recusa();
    const problema = recusa?.problema;
    if (encerraAcessoAoJulgamento(problema?.status)) this.semAcesso.emit();
    if (resultado === 'aceito') {
      this.mensagem.set('Proposta registrada.');
    } else
      this.mensagem.set(
        mensagemDaRecusa(this.envio.recusa(), 'Não foi possível registrar a proposta.'),
      );
    if (resultado !== 'sem-confirmacao') this.atualizar.emit();
    this.focar();
  }

  private focar(): void {
    afterNextRender(() => this.aviso().nativeElement.focus(), { injector: this.injector });
  }
}
