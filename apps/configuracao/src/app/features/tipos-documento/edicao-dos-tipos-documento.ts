import { Validators } from '@angular/forms';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Observable, map } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import {
  deveRotacionarIdempotencyKey,
  idempotencyKey,
  withIdempotencyKey,
} from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { TipoDocumentoDto, TiposDocumentoApi } from '@uniplus/shared-data/configuracao';
import { ligarCodigoDeCadastro } from '../../shared/codigo-de-cadastro';
import { aguardarRecarga } from '../../shared/foco';
import type { ProtecaoDoItem } from '../../shared/protecao-do-catalogo';
import { categoriasDoFormulario } from './categorias-do-formulario';
import { protecaoNoFormulario } from './protecao-no-formulario';
import {
  LIMITE_DO_CODIGO_DO_TIPO_DE_DOCUMENTO,
  ValoresDoTipoDocumento,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  formatosDesconhecidos,
  criarFormularioDeTipoDocumento,
  valoresDoTipoDocumento,
  valoresEmBrancoDoTipoDocumento,
} from './tipo-documento-form';
import {
  anuncioDaConfirmacao,
  mensagemDaRemocao,
  mensagemDoAceite,
} from './tipos-documento.mensagens';
import { TiposDocumentoStore } from './tipos-documento.store';
import {
  aplicarRecusasDoProblema,
  validarParaEnvio,
  marcarConflitoNoCampo,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

/** Vendor code do DomainError `TipoDocumento.CodigoJaExiste` (409). */
const CODIGO_JA_EXISTE = 'uniplus.configuracao.tipo_documento.codigo_ja_existe';
const CAMPO_POR_CONFLITO: ReadonlyMap<string, 'codigo'> = new Map([[CODIGO_JA_EXISTE, 'codigo']]);

type Escrita = 'salvando' | 'removendo' | 'aceitando';
type ModoFormulario = 'criar' | 'editar';

/**
 * Todas as escritas da tela de tipos de documento: o formulário, o salvamento, a remoção e o
 * aceite da recomendação da proteção de dados, os dois com confirmação. É a única dona do
 * indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDosTiposDocumento {
  private readonly api = inject(TiposDocumentoApi);
  private readonly store = inject(TiposDocumentoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeTipoDocumento();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly aceitando = computed(() => this.escrita() === 'aceitando');

  readonly aberto = signal(false);
  readonly formatosLegados = signal<readonly string[]>([]);
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroRemocao = signal<string | null>(null);
  readonly confirmandoAceite = signal(false);
  readonly erroAceite = signal<string | null>(null);
  private readonly tipoEmEdicaoId = signal<string | null>(null);
  readonly modo = computed<ModoFormulario>(() =>
    this.tipoEmEdicaoId() === null ? 'criar' : 'editar',
  );
  private readonly tipoParaRemover = signal<TipoDocumentoDto | null>(null);
  private readonly tipoParaAceitar = signal<TipoDocumentoDto | null>(null);
  /** A proteção que o tipo em edição tinha ao abrir o formulário: a base de comparação do aviso. */
  private readonly protecaoOriginal = signal<ProtecaoDoItem | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultado = signal('');
  private readonly envio = new EnvioPendente<ValoresDoTipoDocumento>();
  private readonly chaveDoAceite = signal(idempotencyKey.create());
  readonly ligacaoDoCodigo = ligarCodigoDeCadastro(
    this.form.controls,
    () => this.modo() === 'criar',
    LIMITE_DO_CODIGO_DO_TIPO_DE_DOCUMENTO,
  );
  /** O valor do formulário como sinal, para os derivados reagirem a cada alteração. */
  private readonly valores = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  readonly categorias = computed(() =>
    categoriasDoFormulario(
      {
        opcoes: this.store.categorias.opcoes(),
        pendente: this.store.categorias.pendente(),
        comErro: this.store.categorias.comErro(),
      },
      this.valores().categoria,
    ),
  );
  private readonly protecao = protecaoNoFormulario({
    form: this.form,
    valores: this.valores,
    tipoEmEdicaoId: this.tipoEmEdicaoId,
    emEdicao: computed(() => this.modo() === 'editar'),
    original: this.protecaoOriginal,
    aprovacao: this.store.aprovacao,
  });
  readonly hipotesesPermitidas = this.protecao.hipotesesPermitidas;
  readonly decididoEmEdicao = this.protecao.decididoEmEdicao;
  readonly avisaNovaAprovacao = this.protecao.avisaNovaAprovacao;

  readonly mensagemDaConfirmacao = computed(() => mensagemDaRemocao(this.tipoParaRemover()));
  readonly mensagemDoAceite = computed(() => {
    const tipo = this.tipoParaAceitar();
    const situacao = tipo === null ? null : this.store.aprovacao.aprovacaoDe(tipo.id);
    return mensagemDoAceite(tipo, situacao?.classificacaoRecomendada?.rotulo);
  });
  readonly anuncioDaRemocao = computed(() =>
    anuncioDaConfirmacao(this.tipoParaRemover(), this.removendo(), this.erroRemocao(), {
      andamento: 'Removendo',
      recusa: 'remover',
    }),
  );
  readonly anuncioDoAceite = computed(() =>
    anuncioDaConfirmacao(this.tipoParaAceitar(), this.aceitando(), this.erroAceite(), {
      andamento: 'Aceitando a recomendação para',
      recusa: 'aceitar a recomendação para',
    }),
  );
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando tipo de documento.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.confirmandoAceite() || this.aberto() ? '' : this.resultado(),
  );

  abrirCadastro(): void {
    this.abrirFormulario(null, valoresEmBrancoDoTipoDocumento(), null, []);
  }

  abrirEdicao(tipo: TipoDocumentoDto): void {
    this.abrirFormulario(
      tipo.id,
      valoresDoTipoDocumento(tipo),
      {
        classificacaoProtecao: tipo.classificacaoProtecao.codigo,
        hipoteseLegal: tipo.hipoteseLegal.codigo,
        finalidadeTratamento: tipo.finalidadeTratamento,
      },
      formatosDesconhecidos(tipo.formatosAceitos),
    );
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  pedirRemocao(tipo: TipoDocumentoDto): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erroRemocao.set(null);
    this.tipoParaRemover.set(tipo);
    this.confirmando.set(true);
  }

  pedirAceite(tipo: TipoDocumentoDto): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erroAceite.set(null);
    this.tipoParaAceitar.set(tipo);
    this.chaveDoAceite.set(idempotencyKey.create());
    this.confirmandoAceite.set(true);
  }

  salvar(): void {
    this.limparRecusasDoEnvio();
    if (!validarParaEnvio(this.form)) return;
    const id = this.tipoEmEdicaoId();
    const modo = this.modo();
    this.gravar('salvando', this.requisicaoDeSalvamento(id), (result) =>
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
    const tipo = this.tipoParaRemover();
    if (tipo === null) return;
    this.gravar(
      'removendo',
      this.api.remover(tipo.id),
      (result) => this.concluirRemocao(tipo, result),
      () => this.erroRemocao.set(null),
    );
  }

  aceitarConfirmado(): void {
    const tipo = this.tipoParaAceitar();
    if (tipo === null) return;
    const contexto = withIdempotencyKey(this.chaveDoAceite());
    this.gravar(
      'aceitando',
      this.api.aceitarRecomendacao(tipo.id, contexto),
      (result) => this.concluirAceite(tipo, result),
      () => this.erroAceite.set(null),
    );
  }

  private limparRecusasDoEnvio(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
  }

  private abrirFormulario(
    id: string | null,
    valores: ValoresDoTipoDocumento,
    protecao: ProtecaoDoItem | null,
    formatos: readonly string[],
  ): void {
    if (this.gravando()) return;
    this.configurarFormatosLegados(formatos);
    this.iniciarContextoDaEdicao(id, protecao);
    const pendente = abrirNoFormulario(this.form, this.envio, id ?? 'novo', valores);
    this.limparRecusasDoEnvio();
    if (pendente) this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    this.aberto.set(true);
  }

  private configurarFormatosLegados(formatos: readonly string[]): void {
    this.formatosLegados.set(formatos);
    this.form.controls.confirmarSubstituicaoDosFormatos.setValidators(
      formatos.length ? Validators.requiredTrue : null,
    );
  }

  private iniciarContextoDaEdicao(id: string | null, protecao: ProtecaoDoItem | null): void {
    this.resultado.set('');
    this.tipoEmEdicaoId.set(id);
    this.protecaoOriginal.set(protecao);
    this.ligacaoDoCodigo.reiniciar();
  }

  /** A única trava de gravação: com uma escrita (ou a recarga dela) em curso, nada parte nem se apaga. */
  private gravar<T>(
    tipo: Escrita,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
    aoIniciar: () => void = () => undefined,
  ): void {
    if (this.gravando()) return;
    aoIniciar();
    this.escrita.set(tipo);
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
    const desfecho = modo === 'criar' ? 'Tipo de documento criado' : 'Tipo de documento atualizado';
    this.resultado.set(`${desfecho}.`);
    this.notifications.success(desfecho);
    this.aberto.set(false);
    this.recarregarAposSalvar(modo);
  }

  private concluirRemocao(tipo: TipoDocumentoDto, result: ApiResult<void>): void {
    if (!result.ok) {
      this.erroRemocao.set(this.recusarConfirmacao(result.problem));
      return;
    }
    this.resultado.set(`Tipo de documento ${tipo.codigo} removido.`);
    this.notifications.success('Tipo de documento removido', tipo.codigo);
    this.confirmando.set(false);
    this.tipoParaRemover.set(null);
    this.recarregar();
  }

  private concluirAceite(tipo: TipoDocumentoDto, result: ApiResult<void>): void {
    if (result.ok) {
      this.resultado.set(`Recomendação do tipo de documento ${tipo.codigo} aceita.`);
      this.notifications.success('Recomendação aceita', tipo.codigo);
      this.confirmandoAceite.set(false);
      this.tipoParaAceitar.set(null);
      this.recarregar();
      return;
    }
    if (deveRotacionarIdempotencyKey(result.problem))
      this.chaveDoAceite.set(idempotencyKey.create());
    // A recusa pode vir de um item que mudou em outra sessão: a situação e a lista são relidas.
    this.erroAceite.set(this.recusarConfirmacao(result.problem));
    this.recarregar();
  }

  /** A mensagem da recusa para o diálogo; só a falha do servidor (5xx) avisa também por toast. */
  private recusarConfirmacao(problem: ProblemDetails): string {
    const titulo = this.problemI18n.resolve(problem).title;
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: titulo });
    return titulo;
  }

  private acompanharReleitura(): void {
    this.recarga.iniciar();
    this.store.aprovacao.carregar();
  }

  private recarregar(): void {
    this.acompanharReleitura();
    this.store.recarregar();
  }

  private recarregarAposSalvar(modo: ModoFormulario): void {
    if (modo === 'criar') {
      this.recarregar();
      return;
    }
    this.acompanharReleitura();
    this.store.recarregarPaginaAtual();
  }

  /**
   * Com causas abaixo de 500, elas decidem o lugar de cada mensagem. Sem causas, só o 409
   * de duplicidade pertence a um campo, pelo código. Os demais conflitos (processamento da chave, concorrência) e o 404 não
   * dizem nada de um campo: a mensagem vai ao alerta.
   */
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
}
