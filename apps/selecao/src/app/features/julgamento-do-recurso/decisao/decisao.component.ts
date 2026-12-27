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
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  EnvioComDesfecho,
  recusasDoProblema,
  type DesfechoDoComando,
} from '@uniplus/shared-core/http';
import {
  JulgamentoDoRecursoApi,
  type JulgamentoDeRecursoParaABancaDto,
  type LocalDoJulgamentoDeRecurso,
  type PedidoDeDecisaoDoJulgamento,
  type ReciboDaDecisaoDoJulgamento,
} from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
  separarItens,
} from '@uniplus/shared-ui/components';
import { mensagemDaRecusa } from '../conducao/mensagem-da-recusa';
import type { EscritoPorCopiar } from '../../comum-das-bancas/escritos-por-copiar.component';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';
import { recursoDeixouDeEstarComVoce } from '../recusa-da-atribuicao';
import {
  justificativaDoParecer,
  TAMANHO_DO_ITEM_DO_EDITAL,
  TAMANHO_MAXIMO_DO_TEXTO,
} from '../../comum-das-bancas/regras-do-parecer';
import { EscritosPorCopiarComponent } from '../../comum-das-bancas/escritos-por-copiar.component';

const ITEM_PENDENTE = 'Acrescente o item digitado ou apague o campo.';
const MAXIMO_DE_ITENS_DO_EDITAL = 20;

@Component({
  selector: 'sel-decisao',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaDoCampoComponent,
    EscritosPorCopiarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decisao.component.html',
})
export class DecisaoComponent implements OnChanges {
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
  private readonly campoItem = viewChild<ElementRef<HTMLInputElement>>('campoItem');
  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });
  protected readonly justificativa = new FormControl('', {
    nonNullable: true,
    validators: justificativaDoParecer,
  });
  protected readonly limiteDaJustificativa = TAMANHO_MAXIMO_DO_TEXTO;
  protected readonly item = new FormControl('', { nonNullable: true });
  protected readonly itens = signal<readonly string[]>([]);
  private readonly texto = toSignal(this.justificativa.valueChanges);
  private readonly textoItem = toSignal(this.item.valueChanges);
  private readonly nomeDoMotivo = signal('');
  private readonly motivoEscolhido = toSignal(this.motivo.valueChanges);
  protected readonly atribuicaoRecusada = signal(false);
  private readonly camposAlterados = signal<readonly string[]>([]);
  temTextoNaoEnviado(): boolean {
    this.texto();
    this.textoItem();
    return (
      !!this.justificativa.value ||
      !!this.item.value ||
      this.itens().length > 0 ||
      !!this.nomeDoMotivo()
    );
  }
  escritos(): EscritoPorCopiar[] {
    this.texto();
    this.textoItem();
    const escritos = [
      { titulo: 'Motivo da decisão', linhas: [this.nomeDoMotivo()] },
      { titulo: 'Justificativa da decisão', linhas: [this.justificativa.value] },
      { titulo: 'Itens do edital', linhas: [...this.itens(), this.item.value] },
    ];
    return escritos
      .map((escrito) => ({ ...escrito, linhas: escrito.linhas.filter(Boolean) }))
      .filter((escrito) => escrito.linhas.length > 0);
  }
  semDesfecho(): boolean {
    return this.envio.semDesfecho();
  }
  protected readonly erroItem = signal('');
  protected readonly mensagem = signal('');
  protected readonly avisoDeMudanca = signal('');
  protected readonly confirmando = signal(false);
  protected readonly envio = new EnvioComDesfecho<
    PedidoDeDecisaoDoJulgamento,
    ReciboDaDecisaoDoJulgamento
  >({
    chamar: (pedido, contexto) =>
      this.api.decidir(this.local(), this.julgamentoId(), pedido, contexto),
    identificar: () => 'decisão',
  });
  protected readonly recusaDosItens = computed(() => {
    if (this.camposAlterados().includes('itensDoEdital')) return '';
    const problema = this.envio.recusa()?.problema;
    return problema?.code?.includes('itens_do_edital') ? problema.detail || problema.title : '';
  });
  protected recusasDoCampo(campo: string) {
    const problema = this.envio.recusa()?.problema;
    if (!problema || this.camposAlterados().includes(campo)) return [];
    return recusasDoProblema(problema).deCampo.filter(
      (recusa) => recusa.campo === campo || recusa.campo.startsWith(`${campo}[`),
    );
  }
  protected readonly sentido = computed(() => {
    const julgamento = this.julgamento();
    this.motivoEscolhido();
    return julgamento?.decididoPorUmaPessoa
      ? julgamento.motivosAceitos.find((motivo) => motivo.id === this.motivo.value)?.sentido.codigo
      : julgamento?.votacao?.placar?.sentido.codigo;
  });
  protected readonly rotuloDoSentido = computed(() => {
    const escolhido = this.motivoEscolhido();
    return this.julgamento()?.motivosAceitos.find((motivo) => motivo.id === escolhido)?.sentido
      .rotulo;
  });
  protected readonly aceitaItens = computed(() => this.sentido() === 'DESFAVORAVEL');
  protected readonly avisaItensNaoEnviados = computed(
    () =>
      !!this.julgamento()?.decididoPorUmaPessoa &&
      this.sentido() === 'FAVORAVEL' &&
      (this.itens().length > 0 || !!this.textoItem()),
  );
  protected readonly indisponibilidade = computed(() => {
    if (this.envio.enviando()) return 'Aguarde o envio da decisão.';
    if (this.consultando()) return 'Aguarde a atualização do julgamento.';
    if (!this.disponivel()) return 'A decisão não está mais disponível. Copie o texto se precisar.';
    return '';
  });
  protected readonly motivos = computed(
    () =>
      this.julgamento()?.motivosAceitos.filter(
        (m) => this.julgamento()?.decididoPorUmaPessoa || m.sentido.codigo === this.sentido(),
      ) ?? [],
  );
  protected readonly disponivel = computed(() => {
    const j = this.julgamento();
    return (
      !!j &&
      !!j.proposta &&
      (j.decididoPorUmaPessoa
        ? j.atribuicao?.situacao.codigo === 'COM_VOCE' && !this.atribuicaoRecusada()
        : !!j.votacao?.placar) &&
      j.minhaParticipacao.conduz &&
      j.situacao.codigo !== 'DECIDIDO'
    );
  });

  constructor() {
    this.observarMudancaDoJulgamento();
    this.observarCampos();
  }

  ngOnChanges(alteracoes: SimpleChanges): void {
    if (alteracoes['julgamento']) this.atribuicaoRecusada.set(false);
    const identidadeMudou = alteracoes['identidade'] && !alteracoes['identidade'].firstChange;
    const julgamentoMudou = alteracoes['julgamentoId'] && !alteracoes['julgamentoId'].firstChange;
    if (!identidadeMudou && !julgamentoMudou) return;
    this.limpar();
    this.atribuicaoRecusada.set(false);
    this.camposAlterados.set([]);
    this.avisoDeMudanca.set('');
  }

  private observarMudancaDoJulgamento(): void {
    let anterior: JulgamentoDeRecursoParaABancaDto | null = null;
    effect(() => {
      const atual = this.julgamento();
      if (anterior && atual) this.tratarMudancaDoJulgamento(anterior, atual);
      if (atual) anterior = atual;
    });
  }

  private tratarMudancaDoJulgamento(
    anterior: JulgamentoDeRecursoParaABancaDto,
    atual: JulgamentoDeRecursoParaABancaDto,
  ): void {
    const propostaMudou = anterior.proposta?.id !== atual.proposta?.id;
    if (!propostaMudou && anterior.situacao.codigo === atual.situacao.codigo) return;
    this.confirmando.set(false);
    this.envio.descartar();
    if (this.temTextoNaoEnviado())
      this.avisoDeMudanca.set(
        propostaMudou
          ? 'A proposta mudou. O texto abaixo foi escrito para a proposta anterior; confira antes de enviar.'
          : 'A situação mudou. Confira o texto antes de enviar.',
      );
  }

  private observarCampos(): void {
    this.motivo.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      this.nomeDoMotivo.set(this.motivos().find((motivo) => motivo.id === id)?.nome ?? '');
      this.limparRecusa('motivoId');
    });
    this.justificativa.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.limparRecusa('justificativa'));
    this.item.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.limparRecusa('itensDoEdital');
      if (this.erroItem() === ITEM_PENDENTE) this.erroItem.set('');
    });
  }

  private limparRecusa(campo: string): void {
    this.camposAlterados.update((campos) => [...campos, campo]);
  }

  private limpar(): void {
    this.motivo.reset();
    this.justificativa.reset();
    this.item.reset();
    this.itens.set([]);
    this.camposAlterados.set([]);
    this.erroItem.set('');
    this.mensagem.set('');
    this.confirmando.set(false);
    this.envio.descartar();
  }

  protected acrescentar(): void {
    const { aceitos, recusados, recusas } = separarItens(
      this.item.value,
      this.itens(),
      TAMANHO_DO_ITEM_DO_EDITAL,
    );
    if (this.itens().length + aceitos.length > MAXIMO_DE_ITENS_DO_EDITAL) {
      this.erroItem.set('Informe no máximo 20 itens.');
      return;
    }
    this.erroItem.set(recusas[0] ?? (aceitos.length ? '' : 'Informe um item do edital.'));
    this.itens.update((itens) => [...itens, ...aceitos]);
    if (aceitos.length) this.item.setValue(recusados.join('; '));
  }

  protected retirar(indice: number): void {
    this.limparRecusa('itensDoEdital');
    this.itens.update((itens) => itens.filter((_, i) => i !== indice));
    this.erroItem.set('');
    this.campoItem()?.nativeElement.focus();
  }

  protected confirmar(): void {
    this.motivo.markAsTouched();
    this.justificativa.markAsTouched();
    if (!this.disponivel() || this.consultando() || this.envio.enviando()) return;
    if (!this.formularioValido()) return;
    this.confirmando.set(true);
  }

  protected async enviar(): Promise<void> {
    const propostaId = this.julgamento()?.proposta?.id;
    if (!propostaId || !this.disponivel() || this.consultando() || this.envio.enviando()) return;
    if (!this.formularioValido()) return;
    this.mensagem.set('');
    this.camposAlterados.set([]);
    const resultado = await this.envio.enviar(
      this.envio.semConfirmacao() ?? this.pedido(propostaId),
    );
    if (resultado) this.tratar(resultado);
  }

  private formularioValido(): boolean {
    const itemPendente = this.aceitaItens() && !!this.item.value.trim();
    if (itemPendente) {
      this.erroItem.set(ITEM_PENDENTE);
      this.campoItem()?.nativeElement.focus();
    }
    return (
      !itemPendente &&
      this.motivo.valid &&
      this.justificativa.valid &&
      this.motivos().some((motivo) => motivo.id === this.motivo.value)
    );
  }

  private pedido(propostaId: string): PedidoDeDecisaoDoJulgamento {
    return {
      propostaId,
      motivoId: this.motivo.value,
      justificativa: this.justificativa.value,
      itensDoEdital: this.aceitaItens() ? this.itens() : [],
    };
  }

  private tratar(resultado: DesfechoDoComando): void {
    const recusa = this.envio.recusa();
    this.tratarAtribuicao();
    if (resultado === 'aceito') this.limpar();
    this.mensagem.set(
      resultado === 'aceito'
        ? 'Decisão registrada.'
        : mensagemDaRecusa(recusa, 'Não foi possível registrar a decisão.'),
    );
    if (resultado !== 'sem-confirmacao') this.atualizar.emit();
    afterNextRender(() => this.aviso().nativeElement.focus(), { injector: this.injector });
  }

  private tratarAtribuicao(): void {
    const problema = this.envio.recusa()?.problema;
    const perdeu = recursoDeixouDeEstarComVoce(problema?.code);
    if (perdeu) this.atribuicaoRecusada.set(true);
    if (!perdeu && encerraAcessoAoJulgamento(problema?.status)) this.semAcesso.emit();
  }
}
