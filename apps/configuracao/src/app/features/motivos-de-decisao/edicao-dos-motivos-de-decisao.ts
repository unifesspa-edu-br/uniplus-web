import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { fraseDaFalhaDoEnvio } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  MotivoDeDecisaoDto,
  MotivosDeDecisaoApi,
  SUBCLASSIFICACOES_DOS_MOTIVOS,
} from '@uniplus/shared-data/selecao';
import { VOCABULARIO_DE_TIPOS_DE_DECISAO } from '@uniplus/shared-data/configuracao';
import { opcoesDoVocabulario } from '@uniplus/shared-data/utils';
import { ItemDaConfirmacao } from '../../shared/confirmacao-de-remocao';
import type { FraseDaOperacao } from '../../shared/confirmacao-de-remocao/confirmacao-de-remocao.component';
import { aguardarRecarga } from '../../shared/foco';
import { EnvioPendente, type AndamentoDaEscrita } from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  MOTIVO_EM_BRANCO,
  ModoDoMotivo,
  ValoresDoMotivo,
  ajustarAoModo,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeMotivo,
  valoresDoMotivo,
} from './motivo-de-decisao-form';
import { MotivosDeDecisaoStore } from './motivos-de-decisao.store';
import {
  avisoDaMudancaDaRegra,
  regraDaSubclassificacao,
  type RegraDaSubclassificacao,
} from './tipos-de-motivo';

type Escrita = 'salvando' | 'situacao';
type MudancaDeSituacao = { readonly motivo: MotivoDeDecisaoDto; readonly ativar: boolean };

const ROTULO_DA_ESCRITA: Readonly<Record<Escrita, string>> = {
  salvando: 'Salvando...',
  situacao: 'Gravando...',
};

const MENSAGEM_DO_BLOQUEIO =
  'Envio sem confirmação. Os campos ficaram bloqueados: reenvie os mesmos dados ou cancele.';

const CODIGO_JA_EXISTE = 'uniplus.selecao.motivo_de_decisao.codigo_ja_existe';

/**
 * Todas as escritas do cadastro de motivos: criar, editar a descrição e desativar ou reativar.
 * É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDosMotivosDeDecisao {
  private readonly api = inject(MotivosDeDecisaoApi);
  private readonly vocabulario = inject(VOCABULARIO_DE_TIPOS_DE_DECISAO);
  private readonly store = inject(MotivosDeDecisaoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly subclassificacoes = inject(SUBCLASSIFICACOES_DOS_MOTIVOS);

  readonly form = criarFormularioDeMotivo();
  readonly controleDoTipo = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });
  private readonly tipoDoFormulario = signal('');
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  private readonly emAndamento = signal<AndamentoDaEscrita | null>(null);
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly mudandoSituacao = computed(() => this.escrita() === 'situacao');
  readonly andamento = computed(() => (this.gravando() ? this.emAndamento() : null));

  readonly aberto = signal(false);
  readonly modo = signal<ModoDoMotivo>('criar');
  readonly erro = signal<string | null>(null);
  /** Os dados de cada motivo (ou da criação em cada tipo) cujo envio ficou sem desfecho. */
  private readonly envio = new EnvioPendente<{ tipo: string; valores: ValoresDoMotivo }>();
  /** Cada mudança de situação de cada motivo: pedi-la de novo retoma o envio sem desfecho. */
  private readonly envioDaSituacao = new EnvioPendente<boolean>();
  /** Falha sem resposta conclusiva: o formulário só admite reenviar os mesmos dados, com a mesma chave. */
  readonly aguardandoReenvio = computed(() => this.aberto() && this.envio.aguardandoReenvio());
  readonly confirmando = signal(false);
  readonly erroDaConfirmacao = signal<string | null>(null);
  private readonly motivoEmEdicaoId = signal<string | null>(null);
  private readonly subclassificacaoEmEdicao = signal('');
  private readonly mudanca = signal<MudancaDeSituacao | null>(null);
  private readonly resultadoDaSituacao = signal('');

  /** O que o tipo e o sentido escolhidos admitem no campo da subclassificação. */
  readonly regra = signal<RegraDaSubclassificacao>('nao-admitida');
  readonly avisoDaSubclassificacao = signal('');
  readonly vocabularioDaSubclassificacao = computed(() =>
    this.subclassificacoes.doTipo(this.tipoDoFormulario()),
  );
  /** O que o vocabulário oferece; na edição, o que foi gravado aparece mesmo sem ele. */
  readonly opcoesDeSubclassificacao = computed(() => {
    const lidas = this.vocabularioDaSubclassificacao()?.itens() ?? [];
    const gravada = this.modo() === 'editar' ? this.subclassificacaoEmEdicao() : '';
    return opcoesDoVocabulario(lidas, gravada ? [gravada] : []);
  });
  readonly tipoEscolhido = computed(() => this.vocabulario.rotulo()(this.tipoDoFormulario()));

  constructor() {
    this.controleDoTipo.valueChanges.pipe(takeUntilDestroyed()).subscribe((tipo) => {
      this.tipoDoFormulario.set(tipo);
      this.aoMudarARegra();
      this.subclassificacoes.carregar();
      if (this.aberto() && this.modo() === 'criar') this.recuperarCriacaoPendente(tipo);
    });
    this.form.controls.sentido.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.aoMudarARegra());
  }

  /** O valor que a regra nova não admite é apagado antes de poder ser enviado. */
  private aoMudarARegra(): void {
    const anterior = this.regra();
    const marcada = this.form.controls.subclassificacao.value !== '';
    this.atualizarRegra();
    if (this.regra() !== anterior) {
      this.form.controls.subclassificacao.reset('');
      this.avisoDaSubclassificacao.set(avisoDaMudancaDaRegra(anterior, this.regra(), marcada));
    }
    ajustarAoModo(this.form, this.modo(), this.regra());
  }

  private atualizarRegra(): void {
    this.regra.set(
      regraDaSubclassificacao(this.controleDoTipo.value, this.form.controls.sentido.value),
    );
  }
  readonly titulo = computed(() =>
    this.modo() === 'criar' ? 'Novo motivo de decisão' : 'Editar motivo de decisão',
  );
  readonly ativando = computed(() => this.mudanca()?.ativar === true);
  readonly tituloDaConfirmacao = computed(() =>
    this.ativando() ? 'Reativar motivo de decisão?' : 'Desativar motivo de decisão?',
  );
  readonly fraseDaConfirmacao = computed<FraseDaOperacao>(() =>
    this.ativando() ? 'Aguarde a reativação terminar.' : 'Aguarde a desativação terminar.',
  );
  readonly itemDaConfirmacao = computed<ItemDaConfirmacao | null>(() => {
    const pendente = this.mudanca();
    if (pendente === null) return null;
    const verbo = pendente.ativar ? 'reativar' : 'desativar';
    return { abertura: `Você está prestes a ${verbo} o motivo`, nome: pendente.motivo.codigo };
  });
  readonly mensagemDaConfirmacao = computed(() =>
    this.ativando()
      ? 'O motivo volta a poder ser escolhido nas novas publicações.'
      : 'O motivo deixa de entrar em novas publicações. Ele permanece onde já foi disponibilizado, inclusive nas decisões já proferidas.',
  );
  /** Dentro do diálogo: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaConfirmacao = computed(() => {
    const pendente = this.mudanca();
    if (pendente === null) return '';
    const motivo = this.erroDaConfirmacao();
    const assunto = `motivo ${pendente.motivo.codigo}`;
    const falha = `Não foi possível alterar o ${assunto}`;
    return motivo ? fraseDaFalhaDoEnvio(motivo, falha, assunto) : '';
  });
  /** Dentro do drawer: o andamento e o bloqueio após envio sem resposta conclusiva, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() => {
    if (this.salvando()) return 'Salvando motivo.';
    return this.aguardandoReenvio() ? MENSAGEM_DO_BLOQUEIO : '';
  });
  /** Na página: a mudança concluída, anunciada quando o diálogo já não está aberto para dizê-la. */
  readonly anuncioDaPagina = computed(() => (this.confirmando() ? '' : this.resultadoDaSituacao()));

  abrirCadastro(): void {
    if (this.gravando()) return;
    this.controleDoTipo.reset(this.store.tipo());
    this.preparar('criar', null, MOTIVO_EM_BRANCO);
  }

  abrirEdicao(motivo: MotivoDeDecisaoDto): void {
    if (this.gravando()) return;
    this.controleDoTipo.reset(motivo.tipo.codigo);
    this.preparar('editar', motivo.id, valoresDoMotivo(motivo));
  }

  /** Descartar um envio sem resposta conclusiva relê a lista: ela mostra se ele chegou a valer. */
  fechar(): void {
    if (this.salvando()) return;
    const pendente = this.aguardandoReenvio();
    this.aberto.set(false);
    if (pendente) this.recarregar();
  }

  /** O X e o Esc do diálogo de confirmação cancelam como o botão Cancelar. */
  aoMudarConfirmacao(aberta: boolean): void {
    if (!aberta) this.cancelarMudanca();
  }

  /** Descartar uma mudança sem resposta conclusiva relê a lista: ela mostra se a mudança valeu. */
  cancelarMudanca(): void {
    if (this.mudandoSituacao()) return;
    this.confirmando.set(false);
    if (!this.envioDaSituacao.aguardandoReenvio()) return;
    this.mudanca.set(null);
    this.recarregar();
  }

  /** Trocar o tipo ou o filtro leva a outra lista: o que estava pendente deixa de valer. */
  abandonarPendencias(): void {
    if (this.escrita() !== null) return;
    this.aberto.set(false);
    this.confirmando.set(false);
    this.mudanca.set(null);
  }

  pedirMudancaDeSituacao(motivo: MotivoDeDecisaoDto, ativar: boolean): void {
    if (this.gravando()) return;
    this.resultadoDaSituacao.set('');
    this.erroDaConfirmacao.set(null);
    this.mudanca.set({ motivo, ativar });
    this.envioDaSituacao.abrir(`${motivo.id}|${ativar}`);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.erro.set(null);
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid || this.controleDoTipo.invalid) {
      this.controleDoTipo.markAsTouched();
      this.form.markAllAsTouched();
      return;
    }
    const id = this.motivoEmEdicaoId();
    const operacao = this.operacaoDeSalvamento(id);
    if (operacao === null) return;
    this.gravar('salvando', id, operacao, (result) => this.concluirSalvamento(result));
  }

  confirmarMudanca(): void {
    const pendente = this.mudanca();
    if (pendente === null) return;
    this.erroDaConfirmacao.set(null);
    const { motivo, ativar } = pendente;
    const chave = this.envioDaSituacao.contexto(ativar);
    const operacao = ativar
      ? this.api.reativar(motivo.id, chave)
      : this.api.desativar(motivo.id, chave);
    this.gravar('situacao', motivo.id, operacao, (result) =>
      this.concluirMudanca(pendente, result),
    );
  }

  private operacaoDeSalvamento(id: string | null): Observable<ApiResult<string | void>> | null {
    const valores = this.form.getRawValue();
    const chave = this.envio.contexto({ tipo: this.controleDoTipo.value, valores });
    if (id !== null) return this.api.atualizar(id, comandoDeAtualizacao(id, valores), chave);
    const criacao = comandoDeCriacao(this.controleDoTipo.value, valores);
    return criacao === null ? null : this.api.criar(criacao, chave);
  }

  /** Com envio sem desfecho do mesmo motivo, volta com os dados dele, travados até o reenvio. */
  private preparar(modo: ModoDoMotivo, id: string | null, valores: ValoresDoMotivo): void {
    this.modo.set(modo);
    this.motivoEmEdicaoId.set(id);
    const pendente = this.envio.abrir(id ?? `novo|${this.controleDoTipo.value}`);
    const abertos = pendente?.valores ?? valores;
    if (pendente) this.controleDoTipo.setValue(pendente.tipo);
    this.repor(abertos);
    this.erro.set(null);
    this.subclassificacaoEmEdicao.set(abertos.subclassificacao);
    this.subclassificacoes.carregar();
    this.aberto.set(true);
  }

  private recuperarCriacaoPendente(tipo: string): void {
    const pendente = this.envio.abrir(`novo|${tipo}`);
    if (pendente === null) return;
    this.repor(pendente.valores);
  }

  /** Repõe o formulário sem tratar os valores como escolha da pessoa, que apagaria a marcação. */
  private repor(valores: ValoresDoMotivo): void {
    this.form.reset(valores, { emitEvent: false });
    this.atualizarRegra();
    this.avisoDaSubclassificacao.set('');
    this.travarOsCampos();
  }

  private gravar<T>(
    tipo: Escrita,
    id: string | null,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    this.emAndamento.set(id === null ? null : { id, rotulo: ROTULO_DA_ESCRITA[tipo] });
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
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
      this.modo() === 'criar' ? 'Motivo de decisão criado' : 'Motivo de decisão atualizado',
    );
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirMudanca(pendente: MudancaDeSituacao, result: ApiResult<void>): void {
    this.envioDaSituacao.concluir(result);
    if (!result.ok) {
      this.recusarMudanca(result.problem);
      return;
    }
    const codigo = pendente.motivo.codigo;
    this.resultadoDaSituacao.set(
      pendente.ativar ? `Motivo ${codigo} reativado.` : `Motivo ${codigo} desativado.`,
    );
    this.notifications.success(pendente.ativar ? 'Motivo reativado' : 'Motivo desativado', codigo);
    this.confirmando.set(false);
    this.mudanca.set(null);
    this.recarregar();
  }

  private recusarMudanca(problem: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problem).title;
    this.erroDaConfirmacao.set(titulo);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: titulo });
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
    } else if (problem.code === CODIGO_JA_EXISTE) {
      const titulo = this.problemI18n.resolve(problem).title;
      marcarRecusaDoServidor(this.form.controls.codigo, problem.code, titulo);
    } else {
      this.recusarSalvamento(problem);
    }
  }

  private recusarSalvamento(problem: ProblemDetails): void {
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erro.set(
      aplicarRecusasDoProblema(problem, this.form, (campo) => this.controleNaTela(campo)),
    );
  }

  /** A recusa de um campo que não está na tela vai para o aviso geral, onde pode ser lida. */
  private controleNaTela(campo: string): ReturnType<typeof controleDoCampoDoServidor> {
    const controle = controleDoCampoDoServidor(campo);
    const oculto = controle === 'subclassificacao' && this.regra() === 'nao-admitida';
    return oculto ? null : controle;
  }

  /**
   * Com envio sem desfecho, nenhum campo muda até o reenvio; sem, vale o que o modo permite: na
   * edição, só a descrição.
   */
  private travarOsCampos(): void {
    if (this.envio.aguardandoReenvio()) {
      this.controleDoTipo.disable({ emitEvent: false });
      this.form.disable({ emitEvent: false });
      return;
    }
    if (this.modo() === 'criar') this.controleDoTipo.enable({ emitEvent: false });
    else this.controleDoTipo.disable({ emitEvent: false });
    this.form.controls.descricao.enable({ emitEvent: false });
    ajustarAoModo(this.form, this.modo(), this.regra());
  }
}
