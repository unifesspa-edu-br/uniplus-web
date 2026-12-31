import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  textoDaRecusaOuTitulo,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  DadosDaTurmaDeIngresso,
  TurmaDeIngressoDto,
  TurmasDeIngressoApi,
} from '@uniplus/shared-data/configuracao';
import {
  EnvioPendente,
  abrirNoFormulario,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../../shared/escrita';
import { aguardarRecarga } from '../../../shared/foco';
import { aplicarRecusasDoProblema, validarParaEnvio } from '../../../shared/formulario';
import {
  ValoresDaTurma,
  controleDoCampoDaTurma,
  criarFormularioDeTurma,
  dadosDaTurma,
  valoresDaTurma,
  valoresEmBrancoDaTurma,
} from './turma-de-ingresso-form';
import { TurmasDeIngressoStore } from './turmas-de-ingresso.store';

type Escrita = 'salvando' | 'removendo';

interface AvisoDeInexistencia {
  readonly titulo: string;
  readonly detalhe?: string;
}

const AVISO_DA_TURMA_AO_SALVAR: AvisoDeInexistencia = {
  titulo: 'A turma não existe mais nesta oferta',
  detalhe: 'A lista foi atualizada.',
};
const AVISO_DA_OFERTA: AvisoDeInexistencia = { titulo: 'A oferta de curso não existe mais' };

function nomeDaTurma(turma: TurmaDeIngressoDto): string {
  return `turma ${turma.numero} de ${turma.anoDeIngresso}`;
}

/**
 * A inexistência se reconhece pelo código, no problema ou numa das causas dele. O aviso da turma
 * muda com a escrita: ao remover, a falta dela é o resultado pedido.
 */
function avisoDeInexistencia(
  problema: ProblemDetails,
  avisoDaTurma: AvisoDeInexistencia,
): AvisoDeInexistencia | undefined {
  const avisos = new Map([
    ['uniplus.configuracao.turma_de_ingresso.nao_encontrada', avisoDaTurma],
    ['uniplus.configuracao.oferta_curso.nao_encontrada', AVISO_DA_OFERTA],
  ]);
  const causas = (problema.errors ?? []).map((causa) => causa.code);
  return [problema.code, ...causas]
    .map((codigo) => avisos.get(codigo))
    .find((aviso) => aviso !== undefined);
}

/**
 * As escritas das turmas: o cadastro e a alteração pelo formulário, e a remoção com confirmação.
 * Todas usam o mesmo indicador de escrita, o que impede uma de partir durante a outra, e o mesmo
 * anúncio na página.
 */
@Injectable()
export class EdicaoDasTurmas {
  private readonly api = inject(TurmasDeIngressoApi);
  private readonly store = inject(TurmasDeIngressoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeTurma();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.falha() !== null),
  );
  /** Inclui a espera pela recarga: outra escrita só parte quando a lista refletir a anterior. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  private readonly turmaEmEdicao = signal<TurmaDeIngressoDto | null>(null);
  readonly modo = computed(() => (this.turmaEmEdicao() === null ? 'criar' : 'editar'));
  readonly titulo = computed(() => {
    const turma = this.turmaEmEdicao();
    return turma ? `Editar ${nomeDaTurma(turma)}` : 'Nova turma';
  });
  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly turmaParaRemover = signal<TurmaDeIngressoDto | null>(null);
  private readonly resultado = signal('');
  private readonly envio = new EnvioPendente<ValoresDaTurma>();

  readonly anuncioDoSalvamento = computed(() => (this.salvando() ? 'Salvando turma.' : ''));
  /** Na página: o desfecho, dito quando o formulário e a confirmação já fecharam. */
  readonly anuncioDaPagina = computed(() =>
    this.aberto() || this.confirmando() ? '' : this.resultado(),
  );
  /** Na confirmação: a recusa, que só faz sentido com ela aberta. */
  readonly anuncioDaRemocao = computed(() => {
    const turma = this.turmaParaRemover();
    const motivo = this.erroDaRemocao();
    return turma && motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a ${nomeDaTurma(turma)}`,
          nomeDaTurma(turma),
        )
      : '';
  });
  readonly mensagemDaConfirmacao = computed(() => {
    const turma = this.turmaParaRemover();
    return turma
      ? `Deseja remover a ${nomeDaTurma(turma)} (${turma.nome})? Ela é apagada em definitivo, e o número e o nome podem ser usados de novo.`
      : 'Deseja remover esta turma?';
  });

  constructor() {
    // O que foi aberto numa oferta não pode ser gravado em outra.
    effect(() => {
      this.store.ofertaId();
      untracked(() => this.descartarEscritaAberta());
    });
  }

  abrirCadastro(): void {
    this.abrir(null, valoresEmBrancoDaTurma());
  }

  abrirEdicao(turma: TurmaDeIngressoDto): void {
    this.abrir(turma, valoresDaTurma(turma));
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  salvar(): void {
    if (this.gravando()) return;
    this.erro.set(null);
    if (!validarParaEnvio(this.form)) return;
    const dados = dadosDaTurma(this.form.getRawValue());
    if (dados === null) return;
    this.enviar(dados);
  }

  pedirRemocao(turma: TurmaDeIngressoDto): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erroDaRemocao.set(null);
    this.turmaParaRemover.set(turma);
    this.confirmando.set(true);
  }

  removerConfirmado(): void {
    const turma = this.turmaParaRemover();
    if (turma === null) return;
    this.erroDaRemocao.set(null);
    this.gravar('removendo', this.api.excluir(this.store.ofertaId(), turma.id), (result) =>
      this.concluirRemocao(result, turma),
    );
  }

  private descartarEscritaAberta(): void {
    this.aberto.set(false);
    this.confirmando.set(false);
    this.turmaParaRemover.set(null);
    this.resultado.set('');
  }

  private abrir(turma: TurmaDeIngressoDto | null, valores: ValoresDaTurma): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.turmaEmEdicao.set(turma);
    const alvo = `${this.store.ofertaId()}|${turma?.id ?? 'nova'}`;
    abrirNoFormulario(this.form, this.envio, alvo, valores);
    this.erro.set(comAvisoDoEnvioPendente(null, this.envio));
    this.aberto.set(true);
  }

  private enviar(dados: DadosDaTurmaDeIngresso): void {
    const cadastro = this.turmaEmEdicao() === null;
    this.gravar('salvando', this.requisicao(dados), (result) => this.concluir(result, cadastro));
  }

  private gravar<T>(
    tipo: Escrita,
    operacao: Observable<ApiResult<T>>,
    aoConcluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      aoConcluir(result);
      this.escrita.set(null);
    });
  }

  private requisicao(dados: DadosDaTurmaDeIngresso): Observable<ApiResult<string | void>> {
    const contexto = this.envio.contexto(this.form.getRawValue());
    const turma = this.turmaEmEdicao();
    const ofertaId = this.store.ofertaId();
    return turma === null
      ? this.api.cadastrar(ofertaId, dados, contexto)
      : this.api.alterar(ofertaId, turma.id, dados, contexto);
  }

  private concluir(result: ApiResult<string | void>, cadastro: boolean): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (result.ok) {
      this.concluirGravacao(cadastro ? 'Turma cadastrada' : 'Turma alterada');
      return;
    }
    const aviso = avisoDeInexistencia(result.problem, AVISO_DA_TURMA_AO_SALVAR);
    if (aviso) this.encerrarPorInexistencia(aviso);
    else this.aplicarFalha(result.problem);
  }

  private concluirRemocao(result: ApiResult<void>, turma: TurmaDeIngressoDto): void {
    if (result.ok) {
      this.concluirGravacao(
        'Turma removida',
        `Turma ${turma.numero} de ${turma.anoDeIngresso} removida.`,
      );
      return;
    }
    const aviso = avisoDeInexistencia(result.problem, {
      titulo: `A ${nomeDaTurma(turma)} já não existia nesta oferta`,
    });
    if (aviso) this.encerrarPorInexistencia(aviso);
    else this.recusarRemocao(result.problem);
  }

  private concluirGravacao(desfecho: string, anuncio = `${desfecho}.`): void {
    this.notifications.success(desfecho);
    this.fecharERecarregar(anuncio);
  }

  private encerrarPorInexistencia({ titulo, detalhe }: AvisoDeInexistencia): void {
    this.notifications.warning(titulo, detalhe);
    this.fecharERecarregar([`${titulo}.`, detalhe].filter(Boolean).join(' '));
  }

  private fecharERecarregar(anuncio: string): void {
    this.resultado.set(anuncio);
    this.aberto.set(false);
    this.confirmando.set(false);
    this.turmaParaRemover.set(null);
    this.recarga.iniciar();
    this.store.recarregar();
  }

  /** As causas marcam os campos delas e vão todas ao aviso do formulário. */
  private aplicarFalha(problema: ProblemDetails): void {
    aplicarRecusasDoProblema(problema, this.form, controleDoCampoDaTurma);
    const titulo = this.problemI18n.resolve(problema).title;
    const texto = textoDaRecusaOuTitulo(problema, titulo);
    this.erro.set(comAvisoDoEnvioPendente(texto, this.envio));
    if (problema.status >= 500) this.notifications.errorFromProblem(problema);
  }

  private recusarRemocao(problema: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problema).title;
    this.erroDaRemocao.set(textoDaRecusaOuTitulo(problema, titulo));
    if (problema.status >= 500) {
      this.notifications.errorFromProblem(problema, { title: titulo });
    }
  }
}
