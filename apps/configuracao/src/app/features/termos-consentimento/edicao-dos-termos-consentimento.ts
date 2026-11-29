import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpContext } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  textoDaRecusaOuTitulo,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { TermosConsentimentoApi } from '@uniplus/shared-data/configuracao';
import { TermoConsentimentoStore } from './termo-consentimento.store';
import {
  AcaoTermo,
  comandoDeCriacao,
  comandoDeRascunho,
  controleDoCampoDoServidor,
  controleDoRascunhoDoServidor,
  criarFormulario,
  criarFormularioRascunho,
  valoresDoRascunho,
} from './termo-consentimento-form';
import {
  aplicarRecusasDoProblema,
  temCausasDeRecusa,
  validarParaEnvio,
} from '../../shared/formulario';
import {
  EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

type Escrita = AcaoTermo | 'criar';
type ValoresDoRascunho = ReturnType<typeof valoresDoRascunho>;

const ANUNCIO_DO_ANDAMENTO: Readonly<Record<Exclude<Escrita, 'remover'>, string>> = {
  criar: 'Criando o termo.',
  rascunho: 'Salvando o rascunho.',
  revisar: 'Marcando o termo como revisado.',
  promover: 'Promovendo a nova versão.',
};

const CODIGO_DE_CONFLITO_DE_CONCORRENCIA =
  'uniplus.configuracao.termo_consentimento.conflito_de_concorrencia';

/**
 * Todas as escritas do termo de consentimento: criação, rascunho, revisão, promoção e remoção.
 * É a única dona do indicador de gravação, então uma escrita impede a outra, e o termo só volta
 * a aceitar ação quando a releitura que segue a escrita termina.
 */
@Injectable()
export class EdicaoDosTermosConsentimento {
  private readonly api = inject(TermosConsentimentoApi);
  private readonly store = inject(TermoConsentimentoStore);
  private readonly router = inject(Router);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly termo = this.store.termo;

  readonly criarForm = criarFormulario();
  readonly rascunhoForm = criarFormularioRascunho();
  readonly formError = signal<string | null>(null);
  readonly acaoErro = signal<string | null>(null);
  readonly confirmRemoverAberto = signal(false);
  /** Pergunta se as alterações não salvas do rascunho podem ser descartadas pela recarga. */
  readonly confirmRecarregarAberto = signal(false);
  /**
   * O servidor recusou a escrita por concorrência: o termo na tela pode não ser o que está
   * gravado. Até a recarga terminar, revisar e promover agiriam sobre um texto que ninguém leu.
   */
  readonly leituraDefasada = signal(false);

  private readonly escrita = signal<Escrita | null>(null);
  /** Cada escrita sobre o termo é um alvo: o envio sem desfecho de uma não muda a chave de outra. */
  private readonly envio = new EnvioPendente<object>();
  /** O rascunho à parte: o reenvio dele repete os dados guardados, mesmo depois de uma releitura. */
  private readonly envioDoRascunho = new EnvioPendente<ValoresDoRascunho>();

  readonly criando = computed(() => this.escrita() === 'criar');
  readonly removendo = computed(() => this.escrita() === 'remover');
  readonly acaoEmAndamento = computed<AcaoTermo | null>(() => {
    const escrita = this.escrita();
    return escrita === 'criar' ? null : escrita;
  });
  /** Inclui a releitura que segue a escrita: o termo só aceita nova ação quando reflete o gravado. */
  readonly processando = computed(() => this.escrita() !== null || this.store.atualizando());

  readonly podeRevisar = computed(() => {
    const termo = this.termo();
    return (
      termo !== null &&
      !this.leituraDefasada() &&
      (termo.textoRascunho ?? '').trim().length > 0 &&
      (termo.baseLegalRascunho ?? '').trim().length > 0
    );
  });
  readonly podePromover = computed(
    () => this.termo()?.revisado === true && !this.leituraDefasada(),
  );
  readonly podeRemover = computed(
    () => this.termo() !== null && this.termo()?.versoes.length === 0,
  );

  /** Fora do diálogo de remoção, que tem a própria região: o que está em curso. */
  readonly anuncioDaAcao = computed(() => {
    const escrita = this.escrita();
    return escrita === null || escrita === 'remover' ? '' : ANUNCIO_DO_ANDAMENTO[escrita];
  });
  /** Dentro do diálogo de remoção: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const nome = this.termo()?.nome ?? '';
    if (this.removendo()) return `Removendo o termo ${nome}.`;
    const motivo = this.acaoErro();
    return motivo && this.confirmRemoverAberto()
      ? `Não foi possível remover o termo ${nome}. ${motivo}`
      : '';
  });

  constructor() {
    effect(() => {
      const termo = this.store.leituraParaFormulario();
      if (!termo) return;
      this.leituraDefasada.set(false);
      // O rascunho com envio sem desfecho fica como foi enviado até o reenvio.
      if (untracked(this.envioDoRascunho.aguardandoReenvio)) return;
      this.rascunhoForm.patchValue(valoresDoRascunho(termo), { emitEvent: false });
      this.rascunhoForm.markAsPristine();
    });
    this.liberarLeituraAoFimDaReleituraBemSucedida();
  }

  criar(): void {
    this.formError.set(null);
    if (!validarParaEnvio(this.criarForm)) return;
    const comando = comandoDeCriacao(this.criarForm);
    const contexto = this.contextoDoEnvio('criar', this.criarForm.getRawValue());
    this.gravar('criar', this.api.criar(comando, contexto), (id) =>
      this.concluirCriacao(id, comando.nome ?? ''),
    );
  }

  salvarRascunho(): void {
    const id = this.id();
    if (id === null || this.termo() === null) return;
    this.acaoErro.set(null);
    this.envioDoRascunho.abrir(`rascunho|${id}`);
    const pendente = this.envioDoRascunho.valoresDoReenvio();
    if (pendente !== null) this.rascunhoForm.reset(pendente, { emitEvent: false });
    if (!validarParaEnvio(this.rascunhoForm)) return;
    const comando = comandoDeRascunho(id, this.rascunhoForm);
    const contexto = this.envioDoRascunho.contexto(this.rascunhoForm.getRawValue());
    this.gravar('rascunho', this.api.editarRascunho(id, comando, contexto), () =>
      this.concluirMutacao('rascunho', 'Rascunho salvo'),
    );
  }

  marcarRevisado(): void {
    const id = this.id();
    if (id === null || !this.podeRevisar()) return;
    const contexto = this.contextoDoEnvio(`revisar|${id}`, { id });
    this.gravar('revisar', this.api.revisar(id, contexto), () =>
      this.concluirMutacao('revisar', 'Termo marcado como revisado'),
    );
  }

  promoverVersao(): void {
    const id = this.id();
    if (id === null || !this.podePromover()) return;
    const contexto = this.contextoDoEnvio(`promover|${id}`, { id });
    this.gravar('promover', this.api.promover(id, contexto), () =>
      this.concluirMutacao('promover', 'Nova versão promovida'),
    );
  }

  pedirRemocao(): void {
    if (this.processando() || !this.podeRemover()) return;
    this.acaoErro.set(null);
    this.confirmRemoverAberto.set(true);
  }

  removerConfirmado(): void {
    const id = this.id();
    if (id === null || !this.podeRemover()) return;
    this.acaoErro.set(null);
    this.gravar('remover', this.api.remover(id), () => this.concluirRemocao());
  }

  /**
   * Com alterações não salvas no rascunho, a recarga só parte depois da confirmação: abre o
   * diálogo e devolve `true`. Quem pede a recarga decide isso antes de contar uma leitura.
   */
  pedirConfirmacaoDaRecarga(): boolean {
    if (!this.podeRecarregar() || !this.rascunhoForm.dirty) return false;
    this.confirmRecarregarAberto.set(true);
    return true;
  }

  /** Devolve se a leitura começou: sem termo, em escrita ou à espera da confirmação, não começa. */
  recarregarTermo(): boolean {
    if (!this.podeRecarregar() || this.pedirConfirmacaoDaRecarga()) return false;
    return this.recarregar();
  }

  /** Devolve se a leitura começou. */
  recarregarConfirmado(): boolean {
    this.confirmRecarregarAberto.set(false);
    return this.podeRecarregar() && this.recarregar();
  }

  /**
   * A releitura que segue uma escrita é silenciosa e não troca a leitura do formulário: o bloqueio
   * só cai quando ela termina sem erro. Se falhar, o termo na tela segue sem prova de ser o gravado.
   */
  private liberarLeituraAoFimDaReleituraBemSucedida(): void {
    let releituraEmCurso = false;
    effect(() => {
      if (this.store.atualizando()) {
        releituraEmCurso = true;
        return;
      }
      if (!releituraEmCurso) return;
      releituraEmCurso = false;
      if (this.store.erro() === null) this.leituraDefasada.set(false);
    });
  }

  /** A chave da escrita: a do envio dela que ficou sem desfecho, ou uma nova. */
  private contextoDoEnvio(alvo: string, valores: object): HttpContext {
    this.envio.abrir(alvo);
    return this.envio.contexto(valores);
  }

  /** Guarda o envio sem desfecho; o formulário da escrita fica travado até o reenvio. */
  private concluirEnvio(escrita: Escrita, result: ApiResult<unknown>): void {
    this.envioDa(escrita).concluir(result);
    if (escrita === 'criar') travarEnquantoAguardaReenvio(this.criarForm, this.envio);
    if (escrita === 'rascunho')
      travarEnquantoAguardaReenvio(this.rascunhoForm, this.envioDoRascunho);
  }

  private envioDa(escrita: Escrita): EnvioPendente<unknown> {
    return escrita === 'rascunho' ? this.envioDoRascunho : this.envio;
  }

  private recarregar(): boolean {
    this.acaoErro.set(null);
    this.store.recarregar();
    return true;
  }

  private podeRecarregar(): boolean {
    return this.id() !== null && !this.processando();
  }

  private id(): string | null {
    return this.store.id();
  }

  /** A única trava: nada parte enquanto outra escrita, ou a releitura dela, não terminou. */
  private gravar<T>(
    escrita: Escrita,
    operacao: Observable<ApiResult<T>>,
    concluir: (dados: T) => void,
  ): void {
    if (this.processando()) return;
    this.escrita.set(escrita);
    if (escrita !== 'criar') this.store.invalidar();
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      this.concluirEnvio(escrita, result);
      if (result.ok) concluir(result.data);
      else this.aplicarFalha(escrita, result.problem);
      this.escrita.set(null);
    });
  }

  private concluirCriacao(id: string, nome: string): void {
    this.notifications.success('Termo criado', nome);
    void this.router.navigate(['/termos-consentimento', id]);
  }

  private concluirMutacao(acao: AcaoTermo, sucesso: string): void {
    this.store.atualizar();
    this.notifications.success(sucesso);
    if (acao === 'rascunho') this.rascunhoForm.markAsPristine();
  }

  private concluirRemocao(): void {
    this.confirmRemoverAberto.set(false);
    this.notifications.success('Termo removido', this.termo()?.nome);
    void this.router.navigate(['/termos-consentimento']);
  }

  private aplicarFalha(escrita: Escrita, problem: ProblemDetails): void {
    if (problem.code === CODIGO_DE_CONFLITO_DE_CONCORRENCIA) this.leituraDefasada.set(true);
    const comCausas = temCausasDeRecusa(problem);
    if (comCausas && (escrita === 'criar' || escrita === 'rascunho')) {
      this.aplicarRecusaDosCampos(escrita, problem);
      return;
    }
    // Nas outras ações não há campo: as causas abaixo de 500 ocupam o lugar do título.
    const erro = escrita === 'criar' ? this.formError : this.acaoErro;
    const titulo = this.problemI18n.resolve(problem).title;
    const texto = comCausas ? textoDaRecusaOuTitulo(problem, titulo) : titulo;
    erro.set(comAvisoDoEnvioPendente(texto, this.envioDa(escrita)));
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  private aplicarRecusaDosCampos(escrita: 'criar' | 'rascunho', problem: ProblemDetails): void {
    if (escrita === 'criar') {
      this.formError.set(
        aplicarRecusasDoProblema(problem, this.criarForm, controleDoCampoDoServidor),
      );
    } else {
      this.acaoErro.set(
        aplicarRecusasDoProblema(problem, this.rascunhoForm, controleDoRascunhoDoServidor),
      );
    }
  }
}
