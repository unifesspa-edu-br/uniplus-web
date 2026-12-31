import { LIMITE_DO_CODIGO_DO_DADO } from './dado-candidato-form';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import {
  deveRotacionarIdempotencyKey,
  idempotencyKey,
  withIdempotencyKey,
} from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  DadoCandidatoDto,
  DadosCandidatoApi,
  VOCABULARIO_DE_TIPOS_DO_DADO,
} from '@uniplus/shared-data/configuracao';
import { ligarCodigoDeCadastro } from '../../shared/codigo-de-cadastro';
import { aguardarRecarga } from '../../shared/foco';
import type { FraseDaOperacao } from '../../shared/confirmacao-de-remocao/confirmacao-de-remocao.component';
import { CODIGO_JA_EXISTE, ehConflitoDeConcorrencia } from './conflitos-do-dado';
import { EdicaoDoDado } from './edicao-do-dado';
import {
  controleDoCampoDoServidor,
  criarFormularioDeDado,
  criarNaApi,
  ligarDependenciasDaCriacao,
} from './dado-candidato-form';
import type { AcaoDeAtivacao } from './dado-candidato.regras';
import { DadosCandidatoStore } from './dados-candidato.store';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
  type AndamentoDaEscrita,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';

type Escrita = 'criando' | 'ativando' | 'aceitando';
type Modo = 'criar' | 'editar';

const MENSAGEM_DE_CONCORRENCIA =
  'Outra pessoa alterou este dado enquanto você decidia. Confira a situação atual dele na lista.';

/** A desativação ou reativação que aguarda a confirmação do administrador. */
export interface PedidoDeAtivacao {
  readonly dado: DadoCandidatoDto;
  readonly acao: AcaoDeAtivacao;
}

/**
 * As escritas da tela de dados fora da edição do dado aberto: a criação, a desativação e
 * reativação com confirmação e o aceite da recomendação da proteção de dados. É a única dona do
 * indicador de gravação delas, então uma escrita impede a outra; as escritas da edição têm a trava
 * da `EdicaoDoDado`, que só existe com a edição aberta, e o drawer modal impede as duas de
 * coexistirem.
 */
@Injectable()
export class EdicaoDosDados {
  private readonly api = inject(DadosCandidatoApi);
  private readonly lista = inject(DadosCandidatoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly editor = inject(EdicaoDoDado);

  readonly form = criarFormularioDeDado();
  readonly dependencias = ligarDependenciasDaCriacao(
    this.form,
    inject(VOCABULARIO_DE_TIPOS_DO_DADO).itens,
  );
  readonly ligacaoDoCodigo = ligarCodigoDeCadastro(
    this.form.controls,
    () => this.modo() === 'criar',
    LIMITE_DO_CODIGO_DO_DADO,
  );

  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.lista.carregando,
    computed(() => this.lista.mensagemDeErro() !== null),
  );
  private readonly emAndamento = signal<AndamentoDaEscrita | null>(null);
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(
    () => this.escrita() !== null || this.recarga.aguardando() || this.editor.aguardandoLista(),
  );
  readonly criando = computed(() => this.escrita() === 'criando');
  /** A espera é desta classe (escrita própria ou a recarga que a segue), e não da edição do dado aberto. */
  private readonly esperaPropria = computed(
    () => this.escrita() !== null || this.recarga.aguardando(),
  );
  readonly andamento = computed(() => (this.esperaPropria() ? this.emAndamento() : null));

  readonly aberto = signal(false);
  readonly modo = signal<Modo>('criar');
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroDaAtivacao = signal<string | null>(null);
  readonly confirmandoAceite = signal(false);
  readonly erroDoAceite = signal<string | null>(null);
  readonly pedido = signal<PedidoDeAtivacao | null>(null);
  private readonly dadoParaAceitar = signal<DadoCandidatoDto | null>(null);
  private readonly resultado = signal('');
  private readonly envioDaCriacao = new EnvioPendente<
    ReturnType<EdicaoDosDados['form']['getRawValue']>
  >();
  private readonly chaveDaAtivacao = signal(idempotencyKey.create());
  private readonly chaveDoAceite = signal(idempotencyKey.create());

  readonly tituloDoDrawer = computed(() =>
    this.modo() === 'criar' ? 'Novo dado do candidato' : 'Dado do candidato',
  );
  readonly tituloDaConfirmacao = computed(() =>
    this.pedido()?.acao === 'REATIVAR'
      ? 'Reativar dado do candidato'
      : 'Desativar dado do candidato',
  );
  readonly fraseDaConfirmacao = computed<FraseDaOperacao>(() =>
    this.pedido()?.acao === 'REATIVAR'
      ? 'Aguarde a reativação terminar.'
      : 'Aguarde a desativação terminar.',
  );
  readonly mensagemDaConfirmacao = computed(() => {
    const pedido = this.pedido();
    if (pedido === null) return '';
    return pedido.acao === 'DESATIVAR'
      ? `Deseja desativar o dado ${pedido.dado.codigo}? Formulários, exigências documentais e critérios novos deixam de ` +
          'poder citá-lo; o que já o cita continua valendo. O dado pode ser reativado depois.'
      : `Deseja reativar o dado ${pedido.dado.codigo}? Ele volta a poder ser citado por formulários, exigências ` +
          'documentais e critérios novos.';
  });
  readonly mensagemDoAceite = computed(() => {
    const dado = this.dadoParaAceitar();
    const recomendada = dado?.definicao.protecao.aprovacao.classificacaoRecomendada;
    return dado && recomendada
      ? `Aceitar a classificação "${recomendada.rotulo}" para "${dado.descritivo.nome}" (${dado.codigo})? ` +
          'O dado fica aprovado com ela, sem nova solicitação, e a proteção de dados é avisada.'
      : 'Aceitar a classificação recomendada pela proteção de dados?';
  });
  readonly anuncioDaAtivacao = computed(() =>
    anuncioDaConfirmacao(this.pedido()?.dado.codigo, this.erroDaAtivacao(), 'dado'),
  );
  readonly anuncioDoAceite = computed(() =>
    anuncioDaConfirmacao(this.dadoParaAceitar()?.codigo, this.erroDoAceite(), 'aceite'),
  );
  /** Dentro do drawer de criação: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaCriacao = computed(() =>
    this.criando() ? 'Criando dado do candidato.' : (this.erro() ?? ''),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.confirmandoAceite() || this.aberto() ? '' : this.resultado(),
  );

  constructor() {
    effect(() => {
      if (!this.aberto()) untracked(() => this.editor.fechar());
    });
    // O alvo é da escrita que o pôs; terminada a espera, uma nova recarga (a do envio da solicitação) não o herda.
    effect(() => {
      if (!this.esperaPropria()) untracked(() => this.emAndamento.set(null));
    });
  }

  abrirCriacao(): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.focoNoDadoCriado.set(false);
    this.modo.set('criar');
    this.ligacaoDoCodigo.reiniciar();
    const emBranco = criarFormularioDeDado().getRawValue();
    const pendente = abrirNoFormulario(this.form, this.envioDaCriacao, 'novo', emBranco);
    this.erro.set(pendente ? AVISO_DO_ENVIO_PENDENTE : null);
    this.aberto.set(true);
  }

  abrirEdicao(id: string): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.focoNoDadoCriado.set(false);
    this.modo.set('editar');
    this.editor.abrir(id);
    this.aberto.set(true);
  }

  fechar(): void {
    if (!this.criando() && !this.editor.bloqueado()) this.aberto.set(false);
  }

  criar(): void {
    if (this.gravando()) return;
    this.erro.set(null);
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const valores = this.form.getRawValue();
    const contexto = this.envioDaCriacao.contexto(valores);
    this.gravar('criando', null, criarNaApi(this.api, valores, contexto), (resultado) =>
      this.aoCriar(resultado, valores.codigo),
    );
  }

  private aoCriar(resultado: ApiResult<string>, codigo: string): void {
    this.envioDaCriacao.concluir(resultado);
    travarEnquantoAguardaReenvio(this.form, this.envioDaCriacao);
    if (resultado.ok) this.concluirCriacao(resultado.data, codigo);
    else this.recusarCriacao(resultado.problem);
  }

  pedirAtivacao(dado: DadoCandidatoDto, acao: AcaoDeAtivacao): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erroDaAtivacao.set(null);
    this.pedido.set({ dado, acao });
    this.chaveDaAtivacao.set(idempotencyKey.create());
    this.confirmando.set(true);
  }

  pedirAceite(dado: DadoCandidatoDto): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erroDoAceite.set(null);
    this.dadoParaAceitar.set(dado);
    this.chaveDoAceite.set(idempotencyKey.create());
    this.confirmandoAceite.set(true);
  }

  /** Desativa ou reativa o dado confirmado; na recusa o diálogo segue aberto com a mensagem da API. */
  confirmarAtivacao(): void {
    const pedido = this.pedido();
    if (pedido === null || this.gravando()) return;
    const { dado, acao } = pedido;
    this.erroDaAtivacao.set(null);
    const rotulo = acao === 'DESATIVAR' ? 'Desativando...' : 'Reativando...';
    this.gravar(
      'ativando',
      { id: dado.id, rotulo },
      this.requisicaoDeAtivacao(pedido),
      (resultado) => this.concluirAtivacao(pedido, resultado),
    );
  }

  /** Aceita a recomendação do dado negado, inclusive o de sistema. */
  confirmarAceite(): void {
    const dado = this.dadoParaAceitar();
    if (dado === null || this.gravando()) return;
    this.erroDoAceite.set(null);
    const contexto = withIdempotencyKey(this.chaveDoAceite());
    this.gravar(
      'aceitando',
      { id: dado.id, rotulo: 'Aceitando...' },
      this.api.aceitarRecomendacao(dado.id, contexto),
      (resultado) => this.concluirAceite(dado, resultado),
    );
  }

  private requisicaoDeAtivacao({ dado, acao }: PedidoDeAtivacao): Observable<ApiResult<void>> {
    return acao === 'DESATIVAR'
      ? this.api.desativar(dado.id)
      : this.api.ativar(dado.id, withIdempotencyKey(this.chaveDaAtivacao()));
  }

  private concluirAtivacao({ dado, acao }: PedidoDeAtivacao, resultado: ApiResult<void>): void {
    if (!resultado.ok) {
      this.erroDaAtivacao.set(this.recusarConfirmacao(resultado.problem, this.chaveDaAtivacao));
      if (ehConflitoDeConcorrencia(resultado.problem)) this.recarregar();
      return;
    }
    const sucesso = acao === 'DESATIVAR' ? 'Dado desativado' : 'Dado reativado';
    this.resultado.set(`${sucesso}: ${dado.codigo}.`);
    this.notifications.success(sucesso, dado.codigo);
    this.confirmando.set(false);
    this.pedido.set(null);
    this.recarregar();
  }

  private concluirAceite(dado: DadoCandidatoDto, resultado: ApiResult<void>): void {
    if (!resultado.ok) {
      this.erroDoAceite.set(this.recusarConfirmacao(resultado.problem, this.chaveDoAceite));
      // A recusa pode vir de um dado que mudou em outra sessão: a lista e a situação são relidas.
      this.recarregar();
      return;
    }
    this.resultado.set(`Recomendação aceita: ${dado.codigo}.`);
    this.notifications.success('Recomendação aceita', dado.codigo);
    this.confirmandoAceite.set(false);
    this.dadoParaAceitar.set(null);
    this.recarregar();
  }

  /** Há uma sobreposição aberta sobre a lista: o drawer ou um diálogo de confirmação. */
  readonly emSobreposicao = computed(
    () => this.aberto() || this.confirmando() || this.confirmandoAceite(),
  );
  /** O dado recém-criado ainda não recebeu o foco que o botão de criar, desmontado, deixou livre. */
  readonly focoNoDadoCriado = signal(false);

  /** Relê a lista e a situação de aprovação; o fim da recarga é o que libera as ações da lista. */
  recarregar(): void {
    this.recarga.iniciar();
    this.lista.recarregar();
  }

  private gravar<T>(
    tipo: Escrita,
    alvo: AndamentoDaEscrita | null,
    operacao: Observable<ApiResult<T>>,
    concluir: (resultado: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    this.emAndamento.set(alvo);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((resultado) => {
      concluir(resultado);
      this.escrita.set(null);
    });
  }

  /** O dado criado continua no drawer, agora em edição: o derivado categórico precisa dos valores antes das regras. */
  private concluirCriacao(id: string, codigo: string): void {
    this.notifications.success('Dado criado', codigo);
    this.resultado.set(`Dado ${codigo} criado.`);
    this.modo.set('editar');
    this.focoNoDadoCriado.set(true);
    this.editor.abrir(id);
    this.recarregar();
  }

  private recusarCriacao(problem: ProblemDetails): void {
    this.erro.set(this.textoDaRecusaDaCriacao(problem));
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  /**
   * Marca os campos que a recusa aponta, pelas causas abaixo de 500 ou, sem elas, pelo código do
   * dado, e devolve o texto da área geral: as causas que a tela não tem onde marcar, e o título
   * quando a recusa não traz causa que a tela mostre nem aponta campo.
   */
  private textoDaRecusaDaCriacao(problem: ProblemDetails): string | null {
    const titulo = this.problemI18n.resolve(problem).title;
    if (temCausasDeRecusa(problem)) {
      return aplicarRecusasDoProblema(problem, this.form, controleDoCampoDoServidor);
    }
    if (problem.code === CODIGO_JA_EXISTE) {
      marcarRecusaDoServidor(this.form.controls.codigo, problem.code, titulo);
      return null;
    }
    return titulo;
  }

  /** A mensagem da recusa para o diálogo; só a falha do servidor (5xx) avisa também por toast. */
  private recusarConfirmacao(problem: ProblemDetails, chave: { set(valor: string): void }): string {
    if (deveRotacionarIdempotencyKey(problem)) chave.set(idempotencyKey.create());
    const titulo = this.problemI18n.resolve(problem).title;
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: titulo });
    return ehConflitoDeConcorrencia(problem) ? MENSAGEM_DE_CONCORRENCIA : titulo;
  }
}

/** O que o diálogo de confirmação anuncia: a recusa, que só faz sentido com ele aberto. */
function anuncioDaConfirmacao(
  codigo: string | undefined,
  motivo: string | null,
  objeto: 'dado' | 'aceite',
): string {
  if (codigo === undefined) return '';
  const alvo = objeto === 'dado' ? `o dado ${codigo}` : `a recomendação do dado ${codigo}`;
  return motivo
    ? fraseDaFalhaDoEnvio(motivo, `Não foi possível concluir a ação sobre ${alvo}`, alvo)
    : '';
}
