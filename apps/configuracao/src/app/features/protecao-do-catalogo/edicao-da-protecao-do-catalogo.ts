import { DecidirProtecaoDoCatalogoRequestDecisao } from '@uniplus/shared-data/configuracao';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { map, type Observable } from 'rxjs';
import {
  type ApiResult,
  ProblemDetails,
  ProblemI18nService,
  distribuirCausas,
  type CausaDeCampo,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ProtecaoDoCatalogoApi,
  type DecidirProtecaoDoCatalogoRequest,
  type DecisaoDaProtecao,
  type DetalheDaProtecaoDoCatalogoDto,
  type ItemDaProtecaoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';
import { comPontoFinal, contarCaracteres } from '@uniplus/shared-utils';
import { aguardarRecarga } from '../../shared/foco';
import { marcarCausasNoControle, textoDasDemaisCausas } from '../../shared/formulario';
import { ProtecaoDoCatalogoStore } from './protecao-do-catalogo.store';
import {
  JUSTIFICATIVA_MAXIMA,
  justificativaPreenchida,
  recomendacoesPara,
  comandoDeJustificativa,
} from './decisao-da-protecao-form';
import { ChaveDaIntencao, enviarComRetentativa } from './envio-da-protecao';

const RAIZ = 'uniplus.configuracao.protecao_do_catalogo.';

/** Recusas que dizem que o item já não está como a tela o mostrou: a fila é relida e a decisão se refaz. */
const RECUSAS_QUE_RELEEM_A_FILA: ReadonlySet<string> = new Set([
  `${RAIZ}item_fora_de_solicitacao`,
  `${RAIZ}conflito_de_concorrencia`,
  `${RAIZ}protecao_mudou`,
  'uniplus.configuracao.tipo_documento.nao_encontrado',
  'uniplus.configuracao.dado_candidato.nao_encontrado',
]);

/**
 * Entrou manifestação técnica depois da leitura: o item é relido para a pessoa ler o que chegou, e a
 * decisão não se reenvia sozinha (UNI-REQ-0374).
 */
const MANIFESTACAO_NAO_LIDA = `${RAIZ}manifestacao_nao_lida`;

/** A manifestação desfavorável vigente exige a justificativa: o erro fica no campo. */
const JUSTIFICATIVA_EXIGIDA = `${RAIZ}justificativa_exigida_pela_manifestacao`;

/**
 * A proteção mudou ou o item saiu da fila. A API pode mandar no mesmo lote a proteção mudada e a
 * manifestação não lida: reler a fila já cobre as duas, e a tela avisa uma vez só.
 */
function releAFila(problem: ProblemDetails): boolean {
  const codigos = [problem.code, ...(problem.errors ?? []).map((erro) => erro.code)];
  return codigos.some((codigo) => RECUSAS_QUE_RELEEM_A_FILA.has(codigo));
}

/** O lote traz, entre os conflitos, a manifestação técnica registrada depois da leitura. */
function temManifestacaoNaoLida(problem: ProblemDetails): boolean {
  return (problem.errors ?? []).some((erro) => erro.code === MANIFESTACAO_NAO_LIDA);
}

const SUCESSO: Readonly<Record<DecisaoDaProtecao, string>> = {
  [DecidirProtecaoDoCatalogoRequestDecisao.APROVACAO]: 'Item aprovado',
  [DecidirProtecaoDoCatalogoRequestDecisao.AJUSTE_RECOMENDADO]: 'Ajuste recomendado',
  [DecidirProtecaoDoCatalogoRequestDecisao.DEVOLUCAO]: 'Item devolvido',
};

@Injectable()
export class EdicaoDaProtecaoDoCatalogo {
  private readonly api = inject(ProtecaoDoCatalogoApi);
  private readonly store = inject(ProtecaoDoCatalogoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.erroDeCarga() !== null),
  );
  private readonly chave = new ChaveDaIntencao();
  readonly detalheAberto = signal(false);
  readonly erroDaDecisao = signal<string | null>(null);
  readonly decidindo = signal(false);
  /** A decisão está sendo gravada ou a fila que a segue ainda é relida. */
  readonly gravando = computed(() => this.decidindo() || this.recarga.aguardando());
  readonly decisaoAberta = signal(false);
  readonly decisaoEmCurso = signal<DecisaoDaProtecao>(
    DecidirProtecaoDoCatalogoRequestDecisao.APROVACAO,
  );
  readonly erroDaDecisaoNoDialogo = signal<string | null>(null);
  readonly erroDaDecisaoNoDrawer = signal<string | null>(null);
  readonly tentouDecidir = signal(false);
  /** A recusa da API que fala da justificativa, mostrada no próprio campo. */
  private readonly recusaDaJustificativa = signal<string | null>(null);
  readonly recomendada = new FormControl('', { nonNullable: true });
  readonly justificativa = new FormControl('', { nonNullable: true });
  /** A recusa da API sobre a justificativa vale até a pessoa mexer no texto. */
  private readonly limparRecusaAoEditar = this.justificativa.valueChanges
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe(() => this.recusaDaJustificativa.set(null));
  readonly tamanhoDaJustificativa = toSignal(
    this.justificativa.valueChanges.pipe(map(contarCaracteres)),
    { initialValue: 0 },
  );

  readonly opcoesDaRecomendacao = computed(() => recomendacoesPara(this.store.detalhe()));
  /** As manifestações vigentes do item aberto, que o diálogo da decisão mostra. */
  readonly manifestacoesVigentes = computed(
    () => this.store.detalhe()?.manifestacoesVigentes ?? [],
  );
  /** A devolução sempre exige justificativa; as demais decisões, diante de manifestação desfavorável vigente. */
  readonly exigeJustificativa = computed(
    () =>
      this.decisaoEmCurso() === DecidirProtecaoDoCatalogoRequestDecisao.DEVOLUCAO ||
      this.store.detalhe()?.aprovacao.manifestacaoDesfavoravel === true,
  );

  /** O erro da justificativa só aparece depois da tentativa de decidir ou quando passa do limite digitado. */
  readonly erroDaJustificativa = computed<string | null>(() => {
    if (this.tamanhoDaJustificativa() > JUSTIFICATIVA_MAXIMA) {
      return 'A justificativa aceita até 2.000 caracteres.';
    }
    if (this.recusaDaJustificativa() !== null) return this.recusaDaJustificativa();
    return this.tentouDecidir() && this.justificativa.invalid ? this.faltaDeJustificativa() : null;
  });

  abrirDetalhe(item: ItemDaProtecaoDoCatalogoDto): void {
    if (this.decidindo()) return;
    this.erroDaDecisaoNoDrawer.set(null);
    this.detalheAberto.set(true);
    this.store.abrirDetalhe(item);
  }

  /**
   * A aprovação passa pelo diálogo, que mostra as manifestações vigentes e recebe a justificativa:
   * opcional, e obrigatória diante de manifestação desfavorável (UNI-REQ-0374).
   */
  aprovar(): void {
    this.abrirDecisao(DecidirProtecaoDoCatalogoRequestDecisao.APROVACAO);
  }

  abrirDecisao(decisao: DecisaoDaProtecao): void {
    if (this.decidindo()) return;
    this.decisaoEmCurso.set(decisao);
    this.erroDaDecisaoNoDialogo.set(null);
    this.recusaDaJustificativa.set(null);
    this.tentouDecidir.set(false);
    this.recomendada.reset('');
    this.justificativa.reset('');
    this.justificativa.setValidators(this.exigeJustificativa() ? [justificativaPreenchida] : []);
    this.justificativa.updateValueAndValidity();
    this.decisaoAberta.set(true);
  }

  confirmarDecisao(): void {
    const item = this.store.detalhe();
    if (item === null || this.decidindo()) return;
    this.tentouDecidir.set(true);
    this.recusaDaJustificativa.set(null);
    if (!this.dialogoValido()) return;
    const decisao = this.decisaoEmCurso();
    const justificativa = this.justificativa.value.trim();
    this.decidir(
      item,
      comandoDeJustificativa(item, decisao, justificativa, this.recomendada.value),
    );
  }

  fecharDetalhe(): void {
    if (!this.decidindo()) this.detalheAberto.set(false);
  }

  fecharDecisao(): void {
    if (!this.decidindo()) this.decisaoAberta.set(false);
  }

  private faltaDeJustificativa(): string {
    return this.decisaoEmCurso() === DecidirProtecaoDoCatalogoRequestDecisao.DEVOLUCAO
      ? 'Informe a justificativa da devolução.'
      : 'Há manifestação desfavorável vigente: informe a justificativa da decisão.';
  }

  private dialogoValido(): boolean {
    if (contarCaracteres(this.justificativa.value.trim()) > JUSTIFICATIVA_MAXIMA) return false;
    if (
      this.decisaoEmCurso() === DecidirProtecaoDoCatalogoRequestDecisao.AJUSTE_RECOMENDADO &&
      this.recomendada.value === ''
    ) {
      this.recomendada.setErrors({ required: true });
      return false;
    }
    return !this.justificativa.invalid;
  }

  /**
   * Registra a decisão. No sucesso o item sai da fila e o drawer fecha. Na recusa a mensagem da API
   * fica junto de onde a decisão foi tomada; quando a proteção mudou ou outra gravação venceu, a fila
   * é relida, porque repetir a mesma decisão não dá certo. O conflito retentável se repete uma vez.
   */
  private decidir(
    item: DetalheDaProtecaoDoCatalogoDto,
    comando: DecidirProtecaoDoCatalogoRequest,
  ): void {
    this.decidindo.set(true);
    this.erroDaDecisao.set(null);
    this.erroDaDecisaoNoDrawer.set(null);
    this.erroDaDecisaoNoDialogo.set(null);
    this.gravar(comando)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        this.decidindo.set(false);
        this.desfecho(item, comando, resultado);
      });
  }

  private gravar(comando: DecidirProtecaoDoCatalogoRequest): Observable<ApiResult<void>> {
    return enviarComRetentativa(
      (contexto) => this.api.decidir(comando, contexto),
      this.chave.para(comando),
    );
  }

  private desfecho(
    item: DetalheDaProtecaoDoCatalogoDto,
    comando: DecidirProtecaoDoCatalogoRequest,
    resultado: ApiResult<void>,
  ): void {
    this.chave.aposResposta(resultado);
    if (resultado.ok) this.concluir(item, SUCESSO[comando.decisao]);
    else this.recusar(resultado.problem);
  }

  private concluir(item: DetalheDaProtecaoDoCatalogoDto, sucesso: string): void {
    this.notifications.success(sucesso, item.nome);
    this.decisaoAberta.set(false);
    this.detalheAberto.set(false);
    this.relerAFila();
  }

  /**
   * A causa geral, quando a API envia, é o motivo mostrado ao usuário; os códigos que pedem
   * releitura continuam relendo a fila ou o item, e a recusa de campo continua marcando o campo.
   */
  private recusar(problem: ProblemDetails): void {
    const { porCampo, gerais } = distribuirCausas(problem.errors, campoDaDecisao);
    const geral = textoDasDemaisCausas(problem, gerais);
    if (porCampo.size > 0) {
      this.marcarCampos(porCampo, problem);
      if (geral !== null) this.mostrarRecusa(geral, problem);
      return;
    }
    this.recusarSemCampo(problem, geral);
  }

  private recusarSemCampo(problem: ProblemDetails, geral: string | null): void {
    const titulo = this.problemI18n.resolve(problem).title;
    const mensagem = geral ?? titulo;
    if (problem.code === JUSTIFICATIVA_EXIGIDA) {
      this.pedirJustificativa(titulo);
      if (geral !== null) this.mostrarRecusa(geral, problem);
    } else if (releAFila(problem)) {
      this.relerAposRecusa(mensagem, problem);
    } else if (problem.code === MANIFESTACAO_NAO_LIDA) {
      this.relerOItem(mensagem);
    } else {
      this.mostrarRecusa(mensagem, problem);
    }
  }

  /**
   * A API devolve num lote só a justificativa exigida pela manifestação e a recusa da classificação
   * recomendada: todas as causas de cada campo vão a ele de uma vez.
   */
  private marcarCampos(
    porCampo: ReadonlyMap<CampoDaDecisao, readonly CausaDeCampo[]>,
    problem: ProblemDetails,
  ): void {
    const daJustificativa = porCampo.get('justificativa');
    const daRecomendada = porCampo.get('classificacaoRecomendada');
    if (daJustificativa)
      this.pedirJustificativa(daJustificativa.map((causa) => causa.message).join(' '));
    if (daRecomendada) marcarCausasNoControle(this.recomendada, daRecomendada, problem);
  }

  /** A justificativa exigida pela manifestação fica no campo do diálogo da decisão. */
  private pedirJustificativa(mensagem: string): void {
    this.tentouDecidir.set(true);
    this.recusaDaJustificativa.set(mensagem);
  }

  private relerOItem(mensagem: string): void {
    this.decisaoAberta.set(false);
    this.erroDaDecisaoNoDrawer.set(
      `${comPontoFinal(mensagem)} O item foi relido; leia a manifestação nova e decida de novo.`,
    );
    this.store.recarregarDetalhe();
  }

  /**
   * Um aviso só para todos os motivos do lote: quando a proteção mudou e também entrou manifestação
   * técnica depois da leitura, o aviso diz as duas coisas.
   */
  private relerAposRecusa(mensagem: string, problem: ProblemDetails): void {
    this.decisaoAberta.set(false);
    this.detalheAberto.set(false);
    const manifestacaoNova =
      problem.code !== MANIFESTACAO_NAO_LIDA && temManifestacaoNaoLida(problem)
        ? ' Também entrou manifestação técnica depois da leitura; leia-a antes de decidir.'
        : '';
    const frase = comPontoFinal(mensagem);
    this.erroDaDecisao.set(
      `${frase} A lista foi atualizada; confira o item e decida de novo.${manifestacaoNova}`,
    );
    this.relerAFila();
  }

  private relerAFila(): void {
    this.recarga.iniciar();
    this.store.carregar();
  }

  private mostrarRecusa(mensagem: string, problem: ProblemDetails): void {
    if (this.decisaoAberta()) this.erroDaDecisaoNoDialogo.set(mensagem);
    else this.erroDaDecisaoNoDrawer.set(mensagem);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: mensagem });
  }
}

type CampoDaDecisao = 'justificativa' | 'classificacaoRecomendada';

/** O campo do diálogo da decisão que a causa aponta, sem diferenciar maiúsculas de minúsculas. */
function campoDaDecisao(campo: string): CampoDaDecisao | null {
  const nome = campo.toLowerCase();
  if (nome === 'justificativa') return 'justificativa';
  return nome === 'classificacaorecomendada' ? 'classificacaoRecomendada' : null;
}
