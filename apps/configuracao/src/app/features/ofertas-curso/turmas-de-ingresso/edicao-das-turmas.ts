import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  textoDaRecusaOuTitulo,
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

interface AvisoDeInexistencia {
  readonly titulo: string;
  readonly detalhe?: string;
}

const INEXISTENCIAS: ReadonlyMap<string, AvisoDeInexistencia> = new Map([
  [
    'uniplus.configuracao.turma_de_ingresso.nao_encontrada',
    { titulo: 'A turma não existe mais nesta oferta', detalhe: 'A lista foi atualizada.' },
  ],
  [
    'uniplus.configuracao.oferta_curso.nao_encontrada',
    { titulo: 'A oferta de curso não existe mais' },
  ],
]);

/** A inexistência se reconhece pelo código, no problema ou numa das causas dele. */
function avisoDeInexistencia(problema: ProblemDetails): AvisoDeInexistencia | undefined {
  const causas = (problema.errors ?? []).map((causa) => causa.code);
  return [problema.code, ...causas]
    .map((codigo) => INEXISTENCIAS.get(codigo))
    .find((aviso) => aviso !== undefined);
}

/** O cadastro e a alteração de turmas: o formulário, o envio e as recusas. */
@Injectable()
export class EdicaoDasTurmas {
  private readonly api = inject(TurmasDeIngressoApi);
  private readonly store = inject(TurmasDeIngressoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeTurma();
  private readonly enviando = signal(false);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.falha() !== null),
  );
  /** Inclui a espera pela recarga: outra escrita só parte quando a lista refletir a anterior. */
  readonly gravando = computed(() => this.enviando() || this.recarga.aguardando());
  readonly salvando = this.enviando.asReadonly();
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  private readonly turmaEmEdicao = signal<TurmaDeIngressoDto | null>(null);
  readonly modo = computed(() => (this.turmaEmEdicao() === null ? 'criar' : 'editar'));
  readonly titulo = computed(() => {
    const turma = this.turmaEmEdicao();
    return turma ? `Editar turma ${turma.numero} de ${turma.anoDeIngresso}` : 'Nova turma';
  });
  private readonly resultado = signal('');
  private readonly envio = new EnvioPendente<ValoresDaTurma>();

  readonly anuncioDoSalvamento = computed(() => (this.salvando() ? 'Salvando turma.' : ''));
  /** Na página: o desfecho, dito quando o drawer já fechou. */
  readonly anuncioDaPagina = computed(() => (this.aberto() ? '' : this.resultado()));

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

  private abrir(turma: TurmaDeIngressoDto | null, valores: ValoresDaTurma): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.turmaEmEdicao.set(turma);
    const alvo = `${this.store.ofertaId}|${turma?.id ?? 'nova'}`;
    abrirNoFormulario(this.form, this.envio, alvo, valores);
    this.erro.set(comAvisoDoEnvioPendente(null, this.envio));
    this.aberto.set(true);
  }

  private enviar(dados: DadosDaTurmaDeIngresso): void {
    const cadastro = this.turmaEmEdicao() === null;
    this.enviando.set(true);
    this.requisicao(dados)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.concluir(result, cadastro);
        this.enviando.set(false);
      });
  }

  private requisicao(dados: DadosDaTurmaDeIngresso): Observable<ApiResult<string | void>> {
    const contexto = this.envio.contexto(this.form.getRawValue());
    const turma = this.turmaEmEdicao();
    const { ofertaId } = this.store;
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
    const aviso = avisoDeInexistencia(result.problem);
    if (aviso) this.encerrarPorInexistencia(aviso);
    else this.aplicarFalha(result.problem);
  }

  private concluirGravacao(desfecho: string): void {
    this.notifications.success(desfecho);
    this.fecharERecarregar(`${desfecho}.`);
  }

  private encerrarPorInexistencia({ titulo, detalhe }: AvisoDeInexistencia): void {
    this.notifications.warning(titulo, detalhe);
    this.fecharERecarregar([`${titulo}.`, detalhe].filter(Boolean).join(' '));
  }

  private fecharERecarregar(anuncio: string): void {
    this.resultado.set(anuncio);
    this.aberto.set(false);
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
}
