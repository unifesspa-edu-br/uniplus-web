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
import { FormArray } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { EnvioComDesfecho, recusasDoProblema } from '@uniplus/shared-core/http';
import {
  JulgamentoDoRecursoApi,
  type JulgamentoDeRecursoParaABancaDto,
  type LocalDoJulgamentoDeRecurso,
  type ReciboDaPropostaDoJulgamento,
  type PedidoDePropostaDoJulgamento,
} from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';
import { formatarNumeroPtBr } from '@uniplus/shared-utils';
import { mensagemDaRecusa } from '../conducao/mensagem-da-recusa';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';
import type { NotaAtual } from '../conteudo/notas-atuais';
import type { EscritoPorCopiar } from '../../comum-das-bancas/escritos-por-copiar.component';
import { recursoDeixouDeEstarComVoce } from '../recusa-da-atribuicao';
import { EscritosPorCopiarComponent } from '../../comum-das-bancas/escritos-por-copiar.component';
import { EditorDeNotasComponent } from './editor-de-notas.component';
import {
  edicoesComAreasCompletas,
  haAreaRepetida,
  linhasParaPedido,
  mesmaNota,
  notasParaPedido,
  rotuloDaArea,
  textosDasNotas,
  type LinhaDeNota,
} from './notas-da-proposta';

interface EnvioDaProposta {
  readonly julgamentoId: string;
  readonly pedido: PedidoDePropostaDoJulgamento;
  readonly linhas: readonly LinhaDeNota[];
}

@Component({
  selector: 'sel-proposta',
  standalone: true,
  imports: [
    DatePipe,
    IndisponivelPeloMotivoDirective,
    ConfirmDialogComponent,
    EditorDeNotasComponent,
    EscritosPorCopiarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proposta.component.html',
  styles: `
    .nota-corrigida {
      overflow-wrap: anywhere;
    }
  `,
})
export class PropostaComponent implements OnChanges {
  readonly identidade = input('');
  readonly julgamento = input.required<JulgamentoDeRecursoParaABancaDto | null>();
  readonly local = input.required<LocalDoJulgamentoDeRecurso>();
  readonly julgamentoId = input.required<string>();
  readonly consultando = input(false);
  readonly notasAtuais = input<readonly NotaAtual[]>([]);
  readonly atualizar = output<void>();
  readonly semAcesso = output<void>();
  private readonly api = inject(JulgamentoDoRecursoApi);
  private readonly injector = inject(Injector);
  private readonly aviso = viewChild.required<ElementRef<HTMLElement>>('aviso');
  protected readonly mensagem = signal('');
  protected readonly confirmando = signal(false);
  protected readonly conferencias = signal(0);
  protected readonly notas = new FormArray<LinhaDeNota>([]);
  protected readonly linhasEnviadas = signal<readonly LinhaDeNota[]>([]);
  private readonly notasAlteradas = toSignal(this.notas.valueChanges);
  protected readonly edicoes = computed(() => this.julgamento()?.edicoesDoEnemQueAceitamNota ?? []);
  protected readonly codigos = computed(() => this.edicoes().map((edicao) => edicao.codigo));
  protected readonly notasGuardadas = computed(() => {
    this.notasAlteradas();
    return this.notas.controls.some((linha) => !this.aceita(linha));
  });
  protected readonly atribuicaoRecusada = signal(false);
  protected readonly podeRegistrar = computed(() => {
    const julgamento = this.julgamento();
    return (
      !!julgamento?.minhaParticipacao?.conduz &&
      (!julgamento.decididoPorUmaPessoa ||
        (julgamento.atribuicao?.situacao.codigo === 'COM_VOCE' && !this.atribuicaoRecusada()))
    );
  });
  protected readonly rotuloDaArea = rotuloDaArea;
  protected readonly formatarNota = (valor: number) => formatarNumeroPtBr(valor, 20);
  protected notaAtual(edicaoCodigo: string, areaCodigo: string): NotaAtual | undefined {
    return this.notasAtuais().find(
      (nota) => nota.edicaoCodigo === edicaoCodigo && nota.areaCodigo === areaCodigo,
    );
  }
  protected readonly envio = new EnvioComDesfecho<EnvioDaProposta, ReciboDaPropostaDoJulgamento>({
    chamar: (comando, contexto) =>
      this.api.propor(this.local(), comando.julgamentoId, contexto, comando.pedido),
    identificar: () => 'proposta',
    conteudoDaChave: ({ julgamentoId, pedido }) => ({ julgamentoId, pedido }),
  });
  protected readonly recusas = computed(() => {
    const problema = this.envio.recusa()?.problema;
    return problema ? recusasDoProblema(problema).deCampo : [];
  });
  protected readonly detalheDaRecusa = computed(() => {
    const recusa = this.envio.recusa();
    if (!this.notas.length || recusa?.incerta) return '';
    return recusa?.problema?.detail || recusa?.problema?.title || '';
  });
  protected readonly outrasRecusas = computed(() => {
    const erros = this.envio.recusa()?.problema?.errors ?? [];
    return erros.filter(
      (erro) =>
        !erro.field || !/^notas\[\d+\]\.(edicaoCodigo|areaCodigo|situacao|nota)$/.test(erro.field),
    );
  });
  protected readonly motivo = computed(() => {
    if (this.envio.enviando()) return 'Aguarde o envio da proposta.';
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (this.julgamento()?.situacao.codigo !== 'PRONTO_PARA_JULGAR')
      return 'O julgamento ainda não está pronto para receber proposta.';
    return '';
  });

  ngOnChanges(alteracoes: SimpleChanges): void {
    if (alteracoes['julgamento']) this.atribuicaoRecusada.set(false);
    if (alteracoes['identidade'] || alteracoes['julgamentoId']) {
      this.notas.clear();
      this.linhasEnviadas.set([]);
      this.conferencias.set(0);
      this.atribuicaoRecusada.set(false);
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
    if (!anterior || !atual) return;
    if (
      anterior.proposta?.id !== atual.proposta?.id ||
      anterior.situacao.codigo !== atual.situacao.codigo
    )
      this.confirmando.set(false);
  }

  protected registrar(): void {
    if (!this.podeRegistrar() || this.motivo()) return;
    if (!this.envio.semConfirmacao() && !this.notasValidas()) return;
    if (this.julgamento()?.proposta && !this.envio.semConfirmacao()) this.confirmando.set(true);
    else void this.enviar();
  }

  private notasValidas(): boolean {
    this.notas.markAllAsTouched();
    this.conferencias.update((total) => total + 1);
    const validas = this.notas.controls.every(
      (linha, i) => !this.aceita(linha) || (linha.valid && !haAreaRepetida(this.notas, i)),
    );
    const completas = edicoesComAreasCompletas(this.notas, this.edicoes());
    if (!validas || !completas) this.mensagem.set('Confira os campos das notas corrigidas.');
    if (!validas || !completas) this.focar();
    return validas && completas;
  }

  private aceita(linha: LinhaDeNota): boolean {
    const codigo = linha.controls.edicaoCodigo.value;
    return this.codigos().length > 0 && (!codigo || this.codigos().includes(codigo));
  }

  readonly temTextoNaoEnviado = computed(() => {
    this.notasAlteradas();
    return this.notas.length > 0;
  });

  escritos(): EscritoPorCopiar[] {
    this.notasAlteradas();
    const linhas = textosDasNotas(this.notas);
    return linhas.length ? [{ titulo: 'Notas corrigidas do ENEM', linhas }] : [];
  }

  semDesfecho(): boolean {
    return this.envio.semDesfecho();
  }

  protected async enviar(): Promise<void> {
    if (!this.podeRegistrar() || this.motivo()) return;
    this.mensagem.set('');
    if (!this.envio.semConfirmacao() && !this.notasValidas()) return;
    const notas = notasParaPedido(this.notas, this.codigos());
    const comando = this.envio.semConfirmacao() ?? {
      julgamentoId: this.julgamentoId(),
      pedido: notas.length ? { notas } : {},
      linhas: linhasParaPedido(this.notas, this.codigos()),
    };
    const resultado = await this.envio.enviar(comando);
    if (!resultado) return;
    this.linhasEnviadas.set(comando.linhas);
    this.tratar(resultado, comando.pedido);
  }

  private tratar(resultado: string, pedido: PedidoDePropostaDoJulgamento): void {
    this.tratarAtribuicao();
    if (resultado === 'aceito') {
      this.retirarNotasEnviadas(pedido);
      this.mensagem.set(
        this.notasGuardadas()
          ? 'Proposta registrada. As notas guardadas não foram enviadas.'
          : 'Proposta registrada.',
      );
    } else this.mensagem.set(this.mensagemDaFalha(resultado, pedido));
    if (resultado !== 'sem-confirmacao') this.atualizar.emit();
    this.focar();
  }

  private mensagemDaFalha(resultado: string, pedido: PedidoDePropostaDoJulgamento): string {
    if (!this.notas.length && !pedido.notas?.length)
      return mensagemDaRecusa(this.envio.recusa(), 'Não foi possível registrar a proposta.');
    if (resultado === 'sem-confirmacao')
      return 'Não foi possível confirmar o envio. Repita o envio para obter o resultado.';
    return 'Não foi possível registrar a proposta. Confira as recusas.';
  }

  private retirarNotasEnviadas(pedido: PedidoDePropostaDoJulgamento): void {
    for (let i = this.notas.length - 1; i >= 0; i--) {
      if (pedido.notas?.some((nota) => mesmaNota(this.notas.at(i), nota))) this.notas.removeAt(i);
    }
  }

  private tratarAtribuicao(): void {
    const problema = this.envio.recusa()?.problema;
    const perdeu = recursoDeixouDeEstarComVoce(problema?.code);
    if (perdeu) this.atribuicaoRecusada.set(true);
    if (!perdeu && encerraAcessoAoJulgamento(problema?.status)) this.semAcesso.emit();
  }

  private focar(): void {
    afterNextRender(() => this.aviso().nativeElement.focus(), { injector: this.injector });
  }
}
