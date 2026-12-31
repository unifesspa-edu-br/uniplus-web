import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CondicaoAtendimentoDto, CondicoesAtendimentoApi } from '@uniplus/shared-data/configuracao';
import {
  CODIGO_RESERVADO,
  CONDICAO_EM_BRANCO,
  ValoresDaCondicao,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeCondicao,
  valoresDaCondicao,
} from './condicao-atendimento-form';
import { ItemDaConfirmacao } from '../../shared/confirmacao-de-remocao';
import { CondicoesAtendimentoStore } from './condicoes-atendimento.store';
import {
  type AndamentoDaEscrita,
  ROTULOS_PADRAO_DA_ESCRITA,
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  marcarConflitoNoCampo,
  validarParaEnvio,
  temCausasDeRecusa,
} from '../../shared/formulario';

type ModoFormulario = 'criar' | 'editar';
type Escrita = 'salvando' | 'removendo';

const CODIGO_JA_EXISTE = 'uniplus.configuracao.condicao_atendimento.codigo_ja_existe';
const CAMPO_POR_CONFLITO: ReadonlyMap<string, 'codigo'> = new Map([[CODIGO_JA_EXISTE, 'codigo']]);

/**
 * Todas as escritas da tela de condições de atendimento: o formulário, o salvamento e a remoção
 * com confirmação. É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDasCondicoesAtendimento {
  private readonly api = inject(CondicoesAtendimentoApi);
  private readonly store = inject(CondicoesAtendimentoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeCondicao();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly aguardandoRecarga = signal(false);
  private readonly emAndamento = signal<AndamentoDaEscrita | null>(null);
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.aguardandoRecarga());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly andamento = this.emAndamento.asReadonly();

  readonly aberto = signal(false);
  readonly modo = signal<ModoFormulario>('criar');
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly condicaoEmEdicaoId = signal<string | null>(null);
  private readonly condicaoParaRemover = signal<CondicaoAtendimentoDto | null>(null);
  private readonly resultadoDaRemocao = signal('');
  private readonly envio = new EnvioPendente<ValoresDaCondicao>();

  readonly titulo = computed(() =>
    this.modo() === 'criar' ? 'Nova condição de atendimento' : 'Editar condição de atendimento',
  );
  readonly itemDaConfirmacao = computed<ItemDaConfirmacao | null>(() => {
    const condicao = this.condicaoParaRemover();
    return condicao
      ? {
          abertura: 'Você está prestes a remover a condição',
          nome: condicao.nome,
          codigo: condicao.codigo,
        }
      : null;
  });
  readonly mensagemDaConfirmacao = computed(() =>
    this.condicaoParaRemover()
      ? 'A remoção impede novos editais de utilizá-la, mas não altera ofertas já congeladas — a cópia por valor de cada processo permanece íntegra.'
      : 'Deseja remover esta condição de atendimento?',
  );
  /** Dentro do diálogo de remoção: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const condicao = this.condicaoParaRemover();
    if (condicao === null) return '';
    const motivo = this.erroDaRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a condição de atendimento ${condicao.nome}`,
          `condição de atendimento ${condicao.nome}`,
        )
      : '';
  });
  /** Dentro do drawer: o andamento, que só faz sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando condição de atendimento.' : '',
  );
  /** Na página: a remoção concluída, anunciada quando o diálogo já não está aberto para dizê-la. */
  readonly anuncioDaPagina = computed(() => (this.confirmando() ? '' : this.resultadoDaRemocao()));

  constructor() {
    this.liberarAoFimDaRecarga();
  }

  abrirCadastro(): void {
    if (this.gravando()) return;
    this.preparar('criar', null, CONDICAO_EM_BRANCO);
  }

  abrirEdicao(condicao: CondicaoAtendimentoDto): void {
    if (this.gravando()) return;
    this.preparar('editar', condicao.id, valoresDaCondicao(condicao));
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  pedirRemocao(condicao: CondicaoAtendimentoDto): void {
    if (this.gravando()) return;
    this.resultadoDaRemocao.set('');
    this.erroDaRemocao.set(null);
    this.condicaoParaRemover.set(condicao);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.erro.set(null);
    if (!validarParaEnvio(this.form)) return;
    const id = this.condicaoEmEdicaoId();
    this.gravar('salvando', id, this.requisicaoDeSalvamento(id), (result) =>
      this.concluirSalvamento(result),
    );
  }

  private requisicaoDeSalvamento(id: string | null): Observable<ApiResult<string | void>> {
    const valores = this.form.getRawValue();
    const chave = this.envio.contexto(valores);
    return id === null
      ? this.api.criar(comandoDeCriacao(valores), chave)
      : this.api.atualizar(id, comandoDeAtualizacao(id, valores), chave);
  }

  removerConfirmado(): void {
    const condicao = this.condicaoParaRemover();
    if (condicao === null) return;
    this.erroDaRemocao.set(null);
    this.gravar('removendo', condicao.id, this.api.remover(condicao.id), (result) =>
      this.concluirRemocao(condicao, result),
    );
  }

  private preparar(modo: ModoFormulario, id: string | null, valores: ValoresDaCondicao): void {
    this.modo.set(modo);
    this.condicaoEmEdicaoId.set(id);
    const pendente = this.envio.abrir(id ?? 'novo');
    this.form.reset(pendente ?? valores);
    this.travarOsCampos();
    this.erro.set(pendente === null ? null : AVISO_DO_ENVIO_PENDENTE);
    this.aberto.set(true);
  }

  private gravar<T>(
    tipo: Escrita,
    id: string | null,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    this.emAndamento.set(id === null ? null : { id, rotulo: ROTULOS_PADRAO_DA_ESCRITA[tipo] });
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      if (!result.ok) this.emAndamento.set(null);
      concluir(result);
      this.escrita.set(null);
    });
  }

  private concluirSalvamento(result: ApiResult<string | void>): void {
    this.envio.concluir(result);
    this.travarOsCampos();
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      return;
    }
    this.notifications.success(
      this.modo() === 'criar'
        ? 'Condição de atendimento criada'
        : 'Condição de atendimento atualizada',
    );
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(condicao: CondicaoAtendimentoDto, result: ApiResult<void>): void {
    if (!result.ok) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      this.erroDaRemocao.set(titulo);
      if (result.problem.status >= 500) {
        this.notifications.errorFromProblem(result.problem, { title: titulo });
      }
      return;
    }
    this.resultadoDaRemocao.set(`Condição de atendimento ${condicao.nome} removida.`);
    this.notifications.success('Condição de atendimento removida');
    this.confirmando.set(false);
    this.condicaoParaRemover.set(null);
    this.recarregar();
  }

  private recarregar(): void {
    this.aguardandoRecarga.set(true);
    this.store.recarregar();
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
      return;
    }
    const mensagem = this.problemI18n.resolve(problem).title;
    if (marcarConflitoNoCampo(problem, mensagem, this.form, CAMPO_POR_CONFLITO)) return;
    this.erro.set(mensagem);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erro.set(aplicarRecusasDoProblema(problem, this.form, controleDoCampoDoServidor));
  }

  /** O envio sem desfecho trava o formulário; o código reservado nunca é editável. */
  private travarOsCampos(): void {
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (this.envio.aguardandoReenvio()) return;
    const codigo = this.form.controls.codigo;
    if (codigo.value === CODIGO_RESERVADO) codigo.disable();
    else codigo.enable();
  }

  private liberarAoFimDaRecarga(): void {
    let iniciou = false;
    effect(() => {
      if (!this.aguardandoRecarga()) {
        iniciou = false;
      } else if (this.store.carregando()) {
        iniciou = true;
      } else if (iniciou) {
        this.aguardandoRecarga.set(false);
        this.emAndamento.set(null);
      }
    });
  }
}
