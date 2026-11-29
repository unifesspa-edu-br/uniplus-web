import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { FaseCanonicaDto, FasesCanonicasApi } from '@uniplus/shared-data/configuracao';
import { rotuloDaUnidade } from '@uniplus/shared-data/organizacao';
import {
  CODIGO_FASE_SOLICITACAO_ISENCAO,
  comandoDeAtualizacao,
  controleDoCampoDoServidor,
  criarFormularioDeFase,
  derivarMarcaDeIsencao,
  sinalizadoresAdmitidos,
  valoresDaFase,
} from './fase-canonica-form';
import { aguardarRecarga } from '../../shared/foco';
import { FasesCanonicasStore } from './fases-canonicas.store';
import {
  type AndamentoDaEscrita,
  ROTULOS_PADRAO_DA_ESCRITA,
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';

type Escrita = 'salvando' | 'removendo';

/**
 * Todas as escritas da tela de tipos de fase: o formulário, o salvamento e a remoção com
 * confirmação. É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDasFasesCanonicas {
  private readonly api = inject(FasesCanonicasApi);
  private readonly store = inject(FasesCanonicasStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeFase();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  private readonly emAndamento = signal<AndamentoDaEscrita | null>(null);
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly andamento = computed(() => (this.gravando() ? this.emAndamento() : null));

  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroRemocao = signal<string | null>(null);
  private readonly faseEmEdicao = signal<FaseCanonicaDto | null>(null);
  private readonly faseEmEdicaoId = computed(() => this.faseEmEdicao()?.id ?? null);
  private readonly faseParaRemover = signal<FaseCanonicaDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultadoDoSalvamento = signal('');
  private readonly resultadoDaRemocao = signal('');
  private readonly envio = new EnvioPendente<
    ReturnType<EdicaoDasFasesCanonicas['form']['getRawValue']>
  >();

  /** Dentro do diálogo de remoção: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const fase = this.faseParaRemover();
    if (!fase) return '';
    if (this.removendo()) return `Removendo a fase ${fase.codigo}.`;
    const motivo = this.erroRemocao();
    return motivo ? `Não foi possível remover a fase ${fase.codigo}. ${motivo}` : '';
  });
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando tipo de fase.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto()
      ? ''
      : this.resultadoDaRemocao() || this.resultadoDoSalvamento(),
  );
  readonly mensagemDaConfirmacao = computed(() => {
    const fase = this.faseParaRemover();
    return fase
      ? `Deseja remover a fase ${fase.codigo}? A remoção impede novos editais de utilizar esta fase, mas não altera o que já foi congelado — a cópia por valor de cada cronograma permanece íntegra (snapshot-copy desacoplado) e não bloqueia esta remoção lógica.`
      : 'Deseja remover este tipo de fase?';
  });

  /**
   * O cadastro e, quando faltar, a unidade já sugerida pela fase em edição, marcada como removida:
   * o campo não esvazia sem aviso, e a API recusa salvar com ela. Sem o cadastro carregado não
   * se afirma que a unidade saiu dele.
   */
  readonly unidadesParaEscolha = computed<
    readonly { id: string; rotulo: string; removida: boolean }[]
  >(() => {
    const cadastro = this.store.unidades
      .opcoes()
      .map((unidade) => ({ id: unidade.id, rotulo: rotuloDaUnidade(unidade), removida: false }));
    const fase = this.store.fases().find((item) => item.id === this.faseEmEdicaoId());
    const sugerida = fase?.unidadeSugerida;
    if (!sugerida || cadastro.some((unidade) => unidade.id === sugerida.origemId)) return cadastro;
    const cadastroCarregado = !this.store.unidades.pendente() && !this.store.unidades.comErro();
    return [
      { id: sugerida.origemId, rotulo: rotuloDaUnidade(sugerida), removida: cadastroCarregado },
      ...cadastro,
    ];
  });

  private readonly codigoAtual = toSignal(this.form.controls.codigo.valueChanges, {
    initialValue: this.form.controls.codigo.value,
  });
  private readonly admitidos = computed(() => sinalizadoresAdmitidos(this.faseEmEdicao()));
  readonly showGrupoAgrupa = computed(() => this.admitidos().agrupaEtapas);
  readonly showGrupoCompl = computed(() => this.admitidos().permiteComplementacao);
  readonly ehFaseDeIsencao = computed(() => this.codigoAtual() === CODIGO_FASE_SOLICITACAO_ISENCAO);

  constructor() {
    this.form.controls.codigo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((codigo) => derivarMarcaDeIsencao(this.form, codigo));
  }

  abrirEdicao(fase: FaseCanonicaDto): void {
    if (this.gravando()) return;
    this.limparResultados();
    this.faseEmEdicao.set(fase);
    const pendente = abrirNoFormulario(this.form, this.envio, fase.id, valoresDaFase(fase));
    this.erro.set(pendente ? AVISO_DO_ENVIO_PENDENTE : null);
    this.recusaDoSalvamento.set('');
    this.aberto.set(true);
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  pedirRemocao(fase: FaseCanonicaDto): void {
    if (this.gravando()) return;
    this.limparResultados();
    this.erroRemocao.set(null);
    this.faseParaRemover.set(fase);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.descartarRecusasAnteriores();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const id = this.faseEmEdicaoId() ?? '';
    this.gravar('salvando', id, this.requisicaoDeSalvamento(id), (result) =>
      this.concluirSalvamento(result),
    );
  }

  private requisicaoDeSalvamento(id: string): Observable<ApiResult<void>> {
    const contexto = this.envio.contexto(this.form.getRawValue());
    return this.api.atualizar(id, comandoDeAtualizacao(id, this.form), contexto);
  }

  removerConfirmado(): void {
    const fase = this.faseParaRemover();
    if (!fase) return;
    this.erroRemocao.set(null);
    this.gravar('removendo', fase.id, this.api.remover(fase.id), (result) =>
      this.concluirRemocao(fase, result),
    );
  }

  private descartarRecusasAnteriores(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
    descartarRecusasDoServidor(this.form);
  }

  private gravar<T>(
    tipo: Escrita,
    faseId: string,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    this.emAndamento.set({ id: faseId, rotulo: ROTULOS_PADRAO_DA_ESCRITA[tipo] });
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      if (!result.ok) this.emAndamento.set(null);
      concluir(result);
      this.escrita.set(null);
    });
  }

  private concluirSalvamento(result: ApiResult<void>): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    this.resultadoDoSalvamento.set('Tipo de fase atualizado.');
    this.notifications.success('Tipo de fase atualizado');
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(fase: FaseCanonicaDto, result: ApiResult<void>): void {
    if (!result.ok) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      this.erroRemocao.set(titulo);
      if (result.problem.status >= 500) {
        this.notifications.errorFromProblem(result.problem, { title: titulo });
      }
      return;
    }
    this.resultadoDaRemocao.set(`Fase ${fase.codigo} removida.`);
    this.notifications.success('Tipo de fase removido', fase.codigo);
    this.confirmando.set(false);
    this.faseParaRemover.set(null);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private limparResultados(): void {
    this.resultadoDaRemocao.set('');
    this.resultadoDoSalvamento.set('');
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
      return;
    }
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erro.set(aplicarRecusasDoProblema(problem, this.form, controleDoCampoDoServidor));
  }
}
