import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { codigoComNome } from '@uniplus/shared-utils';
import { Observable } from 'rxjs';
import {
  ApiResult,
  type CausaDeCampo,
  type CausasDoProblema,
  paginaDoErro,
  paginaDoProblema,
  ProblemDetails,
  ProblemI18nService,
  separarCausas,
  STATUS_HTTP,
  textoDasCausas,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ComposicaoVagasCodigo,
  ModalidadeDto,
  ModalidadesApi,
  NaturezaLegalCodigo,
  RegraRemanejamentoCodigo,
} from '@uniplus/shared-data/configuracao';

import { VocabulariosDaModalidade } from './vocabularios-da-modalidade';
import { EdicaoDaRegraDeAplicabilidade } from './edicao-da-regra-de-aplicabilidade';
import {
  Condicionais,
  RegraSelecao,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeModalidade,
  ehDaRegra,
  marcarCodigoRepetido,
  naturezaCompativelComRegra,
  reconciliarCondicionais,
  remanejamentoPreenchido,
  resumoCondicional,
  valoresDaModalidade,
} from './modalidade-form';
import { ModalidadeFormStore } from './modalidade-form.store';
import type { OpcaoDeReferencia } from './opcao-de-referencia';
import { recusaPorCodigo } from './recusas-da-modalidade';
import { descartarRecusasDoServidor, marcarRecusaDoServidor } from '../../shared/formulario';
import {
  EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

const ROTA_DA_LISTA = ['/modalidades'];

/**
 * A escrita da modalidade: o formulário (campos condicionais, confirmação ao trocar a natureza),
 * a gravação e as recusas do servidor. É a única dona do indicador `salvando`: enquanto uma
 * gravação corre, outra não parte.
 */
/** O que o envio da modalidade leva: os campos do formulário e a regra de aplicabilidade. */
interface DadosDaModalidade {
  readonly valores: ReturnType<ReturnType<typeof criarFormularioDeModalidade>['getRawValue']>;
  readonly regra: ReturnType<EdicaoDaRegraDeAplicabilidade['paraOContrato']>;
}

@Injectable()
export class EdicaoDaModalidade {
  private readonly api = inject(ModalidadesApi);
  private readonly store = inject(ModalidadeFormStore);
  private readonly router = inject(Router);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly aplicabilidade = inject(EdicaoDaRegraDeAplicabilidade);

  readonly vocabularios = inject(VocabulariosDaModalidade);
  readonly form = criarFormularioDeModalidade();
  private readonly id = this.store.id;
  readonly modoEdicao = this.id !== null;
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  /** Sobe a cada envio e a cada recusa: é quando as seções reavaliam os erros e o foco procura o campo recusado. */
  readonly conferencias = signal(0);
  /** A página edita um só registro: o envio dele é o único alvo. */
  private readonly envio = new EnvioPendente<DadosDaModalidade>();

  readonly natureza = signal<NaturezaLegalCodigo | ''>('');
  private readonly composicao = signal<ComposicaoVagasCodigo | ''>('');
  private readonly regra = signal<RegraSelecao>('');
  readonly mostraRemanejamento = computed(
    () => this.natureza() !== '' && this.natureza() !== NaturezaLegalCodigo.AMPLA,
  );
  readonly mostraOrigem = computed(
    () => this.composicao() === ComposicaoVagasCodigo.RETIRADA_DE_OUTRA_MODALIDADE,
  );
  readonly mostraDestino = computed(() => this.regra() === RegraRemanejamentoCodigo.DESTINO_UNICO);
  readonly mostraParFallback = computed(() => this.regra() === RegraRemanejamentoCodigo.CRUZADO);

  /** A modalidade em edição, para não oferecer a si mesma como referência nem acusar o próprio código. */
  private readonly codigoAtual = signal<string | null>(null);
  readonly opcoesReferencia = computed<readonly OpcaoDeReferencia[]>(() =>
    this.store
      .opcoes()
      .filter((m) => m.codigo !== this.codigoAtual())
      .map((m) => ({
        value: m.codigo,
        label: codigoComNome(m.codigo, m.nome),
      })),
  );

  private rotuloDaReferencia(codigo: string): string {
    const m = this.store.opcoes().find((opcao) => opcao.codigo === codigo);
    return m === undefined ? codigo : codigoComNome(m.codigo, m.nome);
  }

  private readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  readonly resumo = computed(() => {
    this.valores();
    const rotulo =
      this.vocabularios.composicoes().find((item) => item.codigo === this.composicao())?.rotulo ??
      '';
    return resumoCondicional(this.condicionais(), this.form.getRawValue(), rotulo, (codigo) =>
      this.rotuloDaReferencia(codigo),
    );
  });

  readonly confirmandoReset = signal(false);
  private naturezaAnterior: NaturezaLegalCodigo | '' = '';
  private naturezaPendente: NaturezaLegalCodigo | '' | null = null;

  constructor() {
    effect(() => {
      const modalidade = this.store.modalidade();
      // Só a chegada da modalidade preenche: ler as escolhas dentro do preenchimento refaria o efeito a cada troca.
      // Com envio sem desfecho, a página fica como foi enviada até o reenvio.
      if (modalidade !== null && !untracked(this.envio.aguardandoReenvio)) {
        untracked(() => this.preencher(modalidade));
      }
    });
    this.inicializarEscolhas();
    this.envio.abrir(this.id ?? 'novo');
  }

  private inicializarEscolhas(): void {
    effect(() => {
      const naturezas = this.vocabularios.naturezas();
      const composicoes = this.vocabularios.composicoes();
      if (this.id !== null) return;
      if (!this.form.controls.naturezaLegal.value && naturezas[0]) {
        this.form.controls.naturezaLegal.setValue(naturezas[0].codigo);
        this.aoMudarNatureza();
      }
      if (!this.form.controls.composicaoVagas.value && composicoes[0]) {
        this.form.controls.composicaoVagas.setValue(composicoes[0].codigo);
        this.aoMudarComposicao();
      }
    });
  }

  private condicionais(): Condicionais {
    return { natureza: this.natureza(), composicao: this.composicao(), regra: this.regra() };
  }

  aoMudarComposicao(): void {
    this.composicao.set(this.form.controls.composicaoVagas.value);
    this.reconciliar();
  }

  aoMudarRegra(): void {
    this.regra.set(this.form.controls.regraRemanejamento.value);
    this.reconciliar();
  }

  aoMudarNatureza(): void {
    const nova = this.form.controls.naturezaLegal.value;
    if (nova === this.naturezaAnterior) return;
    const perderiaArgumentos =
      remanejamentoPreenchido(this.form.getRawValue()) &&
      !naturezaCompativelComRegra(nova, this.form.controls.regraRemanejamento.value);
    if (perderiaArgumentos) {
      this.naturezaPendente = nova;
      this.confirmandoReset.set(true);
      return;
    }
    this.aplicarNatureza(nova);
  }

  confirmarResetNatureza(): void {
    if (this.naturezaPendente !== null) this.aplicarNatureza(this.naturezaPendente);
    this.naturezaPendente = null;
    this.confirmandoReset.set(false);
  }

  /** Reverte a seleção para a natureza anterior, preservando os campos. */
  cancelarResetNatureza(): void {
    this.form.controls.naturezaLegal.setValue(this.naturezaAnterior, { emitEvent: false });
    this.natureza.set(this.naturezaAnterior);
    this.naturezaPendente = null;
    this.confirmandoReset.set(false);
  }

  verificarCodigoDuplicado(): void {
    if (this.modoEdicao) return;
    const control = this.form.controls.codigo;
    const codigo = control.value;
    const repetido = codigo.length > 0 && this.store.opcoes().some((m) => m.codigo === codigo);
    marcarCodigoRepetido(control, repetido);
  }

  salvar(): void {
    this.erro.set(null);
    this.aplicabilidade.recusas.set([]);
    this.conferencias.update((n) => n + 1);
    descartarRecusasDoServidor(this.form);
    this.verificarCodigoDuplicado();
    const regraValida = this.aplicabilidade.conferir();
    if (this.form.invalid || !regraValida) {
      this.form.markAllAsTouched();
      return;
    }
    this.gravar(this.operacaoDeGravacao());
  }

  private operacaoDeGravacao(): Observable<ApiResult<string | void>> {
    const { valores, regra } = this.envio.valoresDoReenvio() ?? {
      valores: this.form.getRawValue(),
      regra: this.aplicabilidade.paraOContrato(),
    };
    const contexto = this.envio.contexto({ valores, regra });
    return this.id === null
      ? this.api.criar(comandoDeCriacao(valores, regra), contexto)
      : this.api.atualizar(this.id, comandoDeAtualizacao(this.id, valores, regra), contexto);
  }

  private gravar(operacao: Observable<ApiResult<string | void>>): void {
    if (this.salvando()) return;
    this.salvando.set(true);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      this.salvando.set(false);
      this.concluirGravacao(result);
    });
  }

  private concluirGravacao(result: ApiResult<string | void>): void {
    this.envio.concluir(result);
    this.travarOsCampos();
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.conferencias.update((n) => n + 1);
      return;
    }
    this.notifications.success(
      this.modoEdicao ? 'Modalidade atualizada' : 'Modalidade criada',
      codigoComNome(this.form.getRawValue().codigo, this.form.getRawValue().nome),
    );
    void this.router.navigate(ROTA_DA_LISTA);
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (this.modalidadeNaoEncontrada(problem)) return;
    if (this.recusarNoFormulario(problem)) return;
    this.erro.set(comAvisoDoEnvioPendente(this.problemI18n.resolve(problem).title, this.envio));
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  /** Na atualização, a modalidade que sumiu leva de volta à lista, antes de qualquer outra recusa. */
  private modalidadeNaoEncontrada(problem: ProblemDetails): boolean {
    if (!this.modoEdicao || problem.status !== STATUS_HTTP.NAO_ENCONTRADO) return false;
    this.notifications.warning(
      'Modalidade não encontrada',
      'Ela foi removida por outra pessoa. A lista será mostrada de novo.',
    );
    void this.router.navigate(ROTA_DA_LISTA);
    return true;
  }

  /** Marca a recusa junto do campo ou da regra; diz se a recusa coube no formulário. */
  private recusarNoFormulario(problem: ProblemDetails): boolean {
    const errosDeCampo = problem.errors ?? [];
    const comRecusasSomadas =
      problem.status === STATUS_HTTP.RECUSA_DE_NEGOCIO || problem.status === STATUS_HTTP.CONFLITO;
    if (comRecusasSomadas && errosDeCampo.length > 0) {
      this.aplicarErrosDeValidacao(separarCausas(errosDeCampo), problem);
      return true;
    }
    return this.recusarPeloCodigo(problem);
  }

  private recusarPeloCodigo(problem: ProblemDetails): boolean {
    const recusa = recusaPorCodigo(problem.code);
    if (recusa === null) return false;
    marcarRecusaDoServidor(
      this.form.controls[recusa.controle],
      problem.code,
      recusa.mensagem,
      paginaDoProblema(problem),
    );
    this.erro.set(null);
    return true;
  }

  private aplicarErrosDeValidacao(causas: CausasDoProblema, problem: ProblemDetails): void {
    const recusasDaRegra: string[] = [];
    const semControle: string[] = [];
    for (const erro of causas.deCampo) {
      if (ehDaRegra(erro.field)) recusasDaRegra.push(erro.message);
      else if (!this.marcarControle(erro, problem))
        semControle.push(`${erro.message} (${erro.code})`);
    }
    this.aplicabilidade.recusas.set(recusasDaRegra);
    const gerais = textoDasCausas(causas.gerais);
    const textos = [...semControle, gerais].filter((texto) => texto !== null);
    this.erro.set(textos.length === 0 ? null : textos.join(' '));
  }

  private marcarControle(erro: CausaDeCampo, problem: ProblemDetails): boolean {
    const porCodigo = recusaPorCodigo(erro.code);
    const nome = porCodigo?.controle ?? controleDoCampoDoServidor(erro.field);
    if (nome === null) return false;
    marcarRecusaDoServidor(
      this.form.controls[nome],
      erro.code,
      porCodigo?.mensagem ?? erro.message,
      paginaDoErro(problem, erro.code),
    );
    return true;
  }

  /** O envio sem desfecho trava a página; fora dele, o código de uma modalidade existente não muda. */
  private travarOsCampos(): void {
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!this.envio.aguardandoReenvio() && this.modoEdicao) {
      this.form.controls.codigo.disable({ emitEvent: false });
    }
  }

  private aplicarNatureza(nova: NaturezaLegalCodigo | ''): void {
    this.natureza.set(nova);
    this.naturezaAnterior = nova;
    this.reconciliar();
  }

  private reconciliar(): void {
    reconciliarCondicionais(this.form, this.natureza(), this.composicao());
    this.regra.set(this.form.controls.regraRemanejamento.value);
  }

  private preencher(dto: ModalidadeDto): void {
    const valores = valoresDaModalidade(dto);
    this.codigoAtual.set(dto.codigo);
    this.form.patchValue(valores, { emitEvent: false });
    this.aplicabilidade.carregar(dto);
    this.form.controls.codigo.disable({ emitEvent: false });
    this.natureza.set(valores.naturezaLegal);
    this.composicao.set(valores.composicaoVagas);
    this.naturezaAnterior = valores.naturezaLegal;
    this.reconciliar();
  }
}
