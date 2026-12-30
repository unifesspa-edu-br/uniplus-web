import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  PERMISSAO,
  PermissoesService,
  UserContextService,
  idDaContaAutenticada,
} from '@uniplus/shared-auth/bootstrap';
import { ListaPorCursor, type EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  recursosSemBancaRequest,
  type RecursoSemBancaDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  ListFooterComponent,
  RecusaNoDialogoComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { focarOResultado } from '../../../../foco-no-resultado';
import type { FaseComBancas } from '../bancas-do-processo';
import {
  EncaminhamentoDoRecurso,
  aLinhaPodeTerMudado,
  complementoDaRecusa,
  type RecursoAEncaminhar,
} from './encaminhamento-do-recurso';
import {
  IndicacaoDaBancaDoRecurso,
  type IndicacaoDoRecurso,
} from './indicacao-da-banca-do-recurso';
import { linhaDoRecurso, type LinhaDoRecurso } from './linha-do-recurso';
import { TEXTOS_DA_RECUSA, quantidadeQueAguarda, recusaDaConsulta } from './situacao-da-consulta';
import { TabelaDosRecursosComponent } from './tabela-dos-recursos.component';

/** Os recursos que nenhuma banca recebeu, para a unidade regularizar e encaminhar. */
@Component({
  selector: 'sel-recursos-da-fase',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ListFooterComponent,
    RecusaNoDialogoComponent,
    RegiaoDeAvisoComponent,
    SpinnerComponent,
    TabelaDosRecursosComponent,
  ],
  providers: [EncaminhamentoDoRecurso, IndicacaoDaBancaDoRecurso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recursos-da-fase.component.html',
})
export class RecursosDaFaseComponent {
  readonly id = input('');
  readonly fase = input<FaseComBancas>({ faseId: '', nome: '' });
  protected readonly faseId = computed(() => this.fase().faseId);

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly usuario = inject(UserContextService);
  private readonly permissoes = inject(PermissoesService);
  protected readonly podeConsultar = computed(() =>
    this.permissoes.temAlguma(PERMISSAO.selecao.bancasConsultar),
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');
  protected readonly ato = inject(EncaminhamentoDoRecurso);
  protected readonly indicacao = inject(IndicacaoDaBancaDoRecurso);
  protected readonly ultimoAto = signal<'encaminhar' | 'indicar'>('encaminhar');
  protected readonly envioAtual = computed(() =>
    this.ultimoAto() === 'encaminhar' ? this.ato.envio : this.indicacao.envio,
  );
  protected readonly recusaAtual = computed(() =>
    this.ultimoAto() === 'encaminhar' ? this.ato.recusa() : this.indicacao.recusa(),
  );
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly concluido = signal('');
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly textosDaRecusa = TEXTOS_DA_RECUSA;

  private readonly local = computed(() => ({ processoId: this.id(), faseId: this.faseId() }));
  private readonly escopo = computed(() => {
    const pessoa = idDaContaAutenticada(this.usuario);
    return pessoa === null || !this.podeConsultar() || !this.id() || !this.faseId()
      ? null
      : `${pessoa}|${this.id()}|${this.faseId()}`;
  });
  readonly lista = new ListaPorCursor<RecursoSemBancaDto>({
    escopo: this.escopo,
    pedido: (pagina) => recursosSemBancaRequest(this.basePath, this.local(), pagina),
  });
  protected readonly linhas = computed(() => this.lista.itens().map(linhaDoRecurso));
  readonly recusaDaLista = computed(() =>
    recusaDaConsulta(this.lista.situacao(), this.lista.problem()),
  );
  protected readonly quantidade = computed(() => {
    const total = this.lista.total();
    return total === null ? '' : quantidadeQueAguarda(total);
  });
  protected readonly idDoImpedimento = computed(() => {
    if (this.envioAtual().enviando()) return `encaminhar-enviando-${this.faseId()}`;
    if (this.envioAtual().semConfirmacao()) return `encaminhar-sem-confirmacao-${this.faseId()}`;
    return this.lista.carregando() ? `encaminhar-carregando-${this.faseId()}` : null;
  });
  protected readonly complemento = computed(() => {
    if (this.envioAtual().semConfirmacao()) return '';
    const detalhe = complementoDaRecusa(this.envioAtual().recusa()?.problema);
    return [
      this.ultimoAto() === 'indicar' && !this.envioAtual().semDesfecho() ? 'Nada foi gravado.' : '',
      detalhe,
    ]
      .filter(Boolean)
      .join(' ');
  });
  protected readonly textoIncerto = computed(() => this.envioAtual().aviso());
  protected readonly leitura = acompanharLeitura({
    assunto: 'recursos que aguardam banca',
    falha: computed(() => {
      const situacao = this.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    destino: () => this.host.nativeElement.querySelector('h2'),
  });

  constructor() {
    effect(() => {
      this.escopo();
      untracked(() => this.esquecer());
    });
  }

  protected pedirParaEncaminhar({ id, descricao }: LinhaDoRecurso): void {
    if (this.idDoImpedimento()) return;
    this.ultimoAto.set('encaminhar');
    void this.encaminhar({ local: this.local(), recursoId: id, descricao });
  }

  protected async encaminhar(recurso: RecursoAEncaminhar): Promise<void> {
    await this.enviar(this.ato.envio, recurso);
  }

  protected pedirIndicacao({ linha, bancaId }: { linha: LinhaDoRecurso; bancaId: string }): void {
    if (this.idDoImpedimento()) return;
    this.ultimoAto.set('indicar');
    void this.indicar({
      local: this.local(),
      recursoId: linha.id,
      descricao: linha.descricao,
      bancaId,
    });
  }

  protected async indicar(recurso: IndicacaoDoRecurso): Promise<void> {
    await this.enviar(this.indicacao.envio, recurso);
  }

  private async enviar<T extends RecursoAEncaminhar>(
    envio: EnvioComDesfecho<T, void>,
    recurso: T,
  ): Promise<void> {
    this.concluido.set('');
    const acionado = document.activeElement;
    const eraIncerto = envio.semConfirmacao() !== null;
    const desfecho = await envio.enviar(recurso);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') this.confirmar(recurso);
    else if (desfecho === 'sem-confirmacao' || eraIncerto) this.lista.recomecar();
    else this.relerSeMudou();
    focarOResultado(acionado, () => this.areaDoResultado().nativeElement, this.injector);
  }

  protected trocarLimite(limite: number | null): void {
    if (limite !== null) this.lista.trocarLimite(limite);
  }

  private confirmar({ descricao }: RecursoAEncaminhar): void {
    const texto = `Recurso encaminhado a uma banca: ${descricao}.`;
    this.concluido.set(texto);
    this.anunciador.dizer(texto);
    // Da primeira página, que é a que traz o total.
    this.lista.recomecar();
  }

  private relerSeMudou(): void {
    const problema = this.envioAtual().recusa()?.problema;
    if (problema && aLinhaPodeTerMudado(problema)) this.lista.recomecar();
  }

  private esquecer(): void {
    this.ato.envio.descartar();
    this.indicacao.envio.descartar();
    this.concluido.set('');
    this.anunciador.dizer('');
  }
}
