import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { merge, Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PrecedenciaFaseDto, PrecedenciasFaseApi } from '@uniplus/shared-data/configuracao';
import { aguardarRecarga } from '../../shared/foco';
import {
  CAMPO_DO_CODIGO_ISOLADO,
  CODIGOS_ERRO_DO_PAR,
  ERRO_NAO_ENCONTRADA,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDePrecedencia,
  descartarErroDoPar,
  valoresDaPrecedencia,
  valoresEmBrancoDaPrecedencia,
} from './precedencia-form';
import { PrecedenciasFaseStore } from './precedencias-fase.store';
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
  validarParaEnvio,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';

type Escrita = 'salvando' | 'removendo';
type ModoFormulario = 'criar' | 'editar';

const descreverPrecedencia = (precedencia: PrecedenciaFaseDto): string =>
  `${precedencia.antecessoraCodigo} → ${precedencia.sucessoraCodigo}`;

/**
 * Todas as escritas da tela de precedência de fase: o formulário, o salvamento e a remoção com
 * confirmação. É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDasPrecedencias {
  private readonly api = inject(PrecedenciasFaseApi);
  private readonly store = inject(PrecedenciasFaseStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDePrecedencia();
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
  private readonly precedenciaEmEdicaoId = signal<string | null>(null);
  readonly modo = computed<ModoFormulario>(() =>
    this.precedenciaEmEdicaoId() === null ? 'criar' : 'editar',
  );
  private readonly precedenciaParaRemover = signal<PrecedenciaFaseDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultadoDoSalvamento = signal('');
  private readonly resultadoDaRemocao = signal('');
  private readonly envio = new EnvioPendente<ReturnType<typeof valoresEmBrancoDaPrecedencia>>();
  private readonly linhaPerdida = signal(false);

  /**
   * A precedência que a pessoa acionou deixou a lista com a sobreposição ainda aberta: ao fechá-la, o
   * foco do navegador volta a um botão que já não existe e iria ao `body`. `true` quando a
   * sobreposição já fechou e a lista terminou de recarregar, momento de levar o foco ao título.
   */
  readonly devolverFocoAoTitulo = computed(
    () => this.linhaPerdida() && !this.aberto() && !this.confirmando() && !this.gravando(),
  );

  readonly tituloDoFormulario = computed(() =>
    this.modo() === 'criar' ? 'Nova precedência' : 'Editar precedência',
  );
  /** Dentro do diálogo de remoção: a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const precedencia = this.precedenciaParaRemover();
    if (!precedencia) return '';
    const motivo = this.erroRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a precedência ${descreverPrecedencia(precedencia)}`,
          `precedência ${descreverPrecedencia(precedencia)}`,
        )
      : '';
  });
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando precedência.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto()
      ? ''
      : this.resultadoDaRemocao() || this.resultadoDoSalvamento(),
  );
  readonly mensagemDaConfirmacao = computed(() => {
    const precedencia = this.precedenciaParaRemover();
    return precedencia
      ? `Deseja remover a precedência de ${precedencia.antecessoraCodigo} para ${precedencia.sucessoraCodigo}? Cronogramas já publicados mantêm a ordem que tinham no momento da publicação.`
      : 'Deseja remover esta precedência?';
  });

  constructor() {
    merge(
      this.form.controls.antecessoraCodigo.valueChanges,
      this.form.controls.sucessoraCodigo.valueChanges,
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => descartarErroDoPar(this.form));
  }

  abrirCadastro(): void {
    this.abrirFormulario(null, valoresEmBrancoDaPrecedencia());
  }

  abrirEdicao(precedencia: PrecedenciaFaseDto): void {
    this.abrirFormulario(precedencia.id, valoresDaPrecedencia(precedencia));
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  pedirRemocao(precedencia: PrecedenciaFaseDto): void {
    if (this.gravando()) return;
    this.linhaPerdida.set(false);
    this.limparResultados();
    this.erroRemocao.set(null);
    this.precedenciaParaRemover.set(precedencia);
    this.confirmando.set(true);
  }

  focoDevolvidoAoTitulo(): void {
    this.linhaPerdida.set(false);
  }

  salvar(): void {
    if (this.gravando()) return;
    this.limparRecusasDoEnvio();
    if (!validarParaEnvio(this.form)) return;
    const id = this.precedenciaEmEdicaoId();
    const modo = this.modo();
    this.gravar('salvando', id, this.requisicaoDeSalvamento(id), (result) =>
      this.concluirSalvamento(result, modo),
    );
  }

  private requisicaoDeSalvamento(id: string | null): Observable<ApiResult<string | void>> {
    const contexto = this.envio.contexto(this.form.getRawValue());
    return id === null
      ? this.api.criar(comandoDeCriacao(this.form), contexto)
      : this.api.atualizar(id, comandoDeAtualizacao(id, this.form), contexto);
  }

  removerConfirmado(): void {
    const precedencia = this.precedenciaParaRemover();
    if (!precedencia || this.gravando()) return;
    this.erroRemocao.set(null);
    this.gravar('removendo', precedencia.id, this.api.remover(precedencia.id), (result) =>
      this.concluirRemocao(precedencia, result),
    );
  }

  private limparRecusasDoEnvio(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
  }

  private abrirFormulario(
    id: string | null,
    valores: ReturnType<typeof valoresEmBrancoDaPrecedencia>,
  ): void {
    if (this.gravando()) return;
    this.linhaPerdida.set(false);
    this.limparResultados();
    this.precedenciaEmEdicaoId.set(id);
    const pendente = abrirNoFormulario(this.form, this.envio, id ?? 'novo', valores);
    this.limparRecusasDoEnvio();
    if (pendente) this.erro.set(AVISO_DO_ENVIO_PENDENTE);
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
      concluir(result);
      this.escrita.set(null);
    });
  }

  private concluirSalvamento(result: ApiResult<string | void>, modo: ModoFormulario): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    const criado = modo === 'criar';
    this.resultadoDoSalvamento.set(criado ? 'Precedência criada.' : 'Precedência atualizada.');
    this.notifications.success(criado ? 'Precedência criada' : 'Precedência atualizada');
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(precedencia: PrecedenciaFaseDto, result: ApiResult<void>): void {
    if (!result.ok) {
      this.recusarRemocao(result.problem);
      return;
    }
    this.resultadoDaRemocao.set(`Precedência ${descreverPrecedencia(precedencia)} removida.`);
    this.notifications.success('Precedência removida', descreverPrecedencia(precedencia));
    this.confirmando.set(false);
    this.precedenciaParaRemover.set(null);
    this.recarregar();
  }

  /** A precedência removida por outra pessoa já não existe: a lista recarrega para refletir isso. */
  private recusarRemocao(problem: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problem).title;
    this.erroRemocao.set(titulo);
    if (ausente(problem)) this.recarregarSemALinha();
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: titulo });
  }

  /** A precedência já não existe: a recarga a tira da lista, com a sobreposição ainda aberta. */
  private recarregarSemALinha(): void {
    this.linhaPerdida.set(true);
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

  /**
   * A precedência ausente sai da lista em qualquer caso. Com causas abaixo de 500, elas decidem o lugar de cada
   * mensagem; sem causas, o código liga a recusa ao campo, e o resto vai ao alerta.
   */
  private aplicarFalha(problem: ProblemDetails): void {
    if (ausente(problem)) this.recarregarSemALinha();
    if (temCausasDeRecusa(problem)) this.aplicarErrosDeValidacao(problem);
    else if (ausente(problem) || !this.marcarPeloCodigo(problem)) this.recusarSemCampo(problem);
  }

  private recusarSemCampo(problem: ProblemDetails): void {
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  /** Marca o campo que o código da recusa aponta e diz se havia um. */
  private marcarPeloCodigo(problem: ProblemDetails): boolean {
    const controle = this.controleDaRecusa(problem.code);
    if (controle === null) return false;
    marcarRecusaDoServidor(controle, problem.code, this.problemI18n.resolve(problem).title);
    return true;
  }

  private controleDaRecusa(code: string): AbstractControl | null {
    if (CODIGOS_ERRO_DO_PAR.has(code)) return this.form.controls.sucessoraCodigo;
    const campo = CAMPO_DO_CODIGO_ISOLADO.get(code);
    return campo === undefined ? null : this.form.controls[campo];
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erro.set(aplicarRecusasDoProblema(problem, this.form, controleDoCampoDoServidor));
  }
}

function ausente(problem: ProblemDetails): boolean {
  return problem.code === ERRO_NAO_ENCONTRADA || problem.status === STATUS_HTTP.NAO_ENCONTRADO;
}
