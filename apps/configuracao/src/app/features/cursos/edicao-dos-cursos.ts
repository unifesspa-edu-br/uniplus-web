import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CursoDto, CursosApi } from '@uniplus/shared-data/configuracao';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import { aguardarRecarga } from '../../shared/foco';
import {
  CURSO_EM_BRANCO,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeCurso,
  valoresDoCurso,
} from './curso-form';
import { CursosStore } from './cursos.store';
import { GruposDoCurso } from './grupos-do-curso';
import { OfertasDoCursoStore } from './ofertas-do-curso.store';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';

type ModoFormulario = 'criar' | 'editar';

type Escrita = 'salvando' | 'removendo';

/** Vendor code do DomainError `Curso.CodigoJaExiste` (uniplus-api, 409 em POST e PUT). */
const CURSO_CODIGO_JA_EXISTE_CODE = 'uniplus.configuracao.curso.codigo_ja_existe';

/** Vendor code do DomainError `Curso.RemocaoBloqueadaPorOfertaCurso` (uniplus-api, 409 em DELETE). */
const REMOCAO_BLOQUEADA_POR_OFERTA_CODE =
  'uniplus.configuracao.curso.remocao_bloqueada_por_oferta_curso';

/**
 * As escritas de curso: o formulário de cadastro e edição (abertura, validação e recusas do
 * servidor) e a remoção com confirmação. Salvar e remover compartilham um só indicador, então
 * enquanto uma escrita está em curso a outra não parte.
 */
@Injectable()
export class EdicaoDosCursos {
  private readonly api = inject(CursosApi);
  private readonly store = inject(CursosStore);
  private readonly ofertas = inject(OfertasDoCursoStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly grupos = inject(GruposDoCurso);

  readonly form = criarFormularioDeCurso();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Há escrita em curso ou a lista ainda não refletiu o que foi gravado: outra não parte. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  /** O formulário está sendo enviado. */
  readonly salvando = computed(() => this.escrita() === 'salvando');
  /** Uma remoção está em curso; o formulário não foi enviado. */
  readonly removendo = computed(() => this.escrita() === 'removendo');
  /** O mesmo sinal que a leitura dos grupos observa para saber se o drawer está aberto. */
  readonly aberto = this.grupos.formularioAberto;
  readonly modo = signal<ModoFormulario>('criar');
  readonly erro = signal<string | null>(null);
  readonly titulo = computed(() => (this.modo() === 'criar' ? 'Novo curso' : 'Editar curso'));

  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly cursoParaRemover = signal<CursoDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultadoDoSalvamento = signal('');
  private readonly resultadoDaRemocao = signal('');

  /** Dentro do diálogo de remoção: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const curso = this.cursoParaRemover();
    if (curso === null) {
      return '';
    }
    if (this.removendo()) {
      return `Removendo o curso ${curso.codigo}.`;
    }
    const motivo = this.erroDaRemocao();
    return motivo ? `Não foi possível remover o curso ${curso.codigo}. ${motivo}` : '';
  });
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando curso.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto()
      ? ''
      : this.resultadoDaRemocao() || this.resultadoDoSalvamento(),
  );

  readonly mensagemDaConfirmacao = computed(() => {
    const curso = this.cursoParaRemover();
    return curso
      ? `Deseja remover ${curso.codigo} — ${curso.nome}? A remoção é lógica (soft-delete) e preserva o histórico. Se o curso for a matriz de uma oferta de curso ativa, a remoção será bloqueada.`
      : 'Deseja remover este curso?';
  });

  private readonly cursoEmEdicaoId = signal<string | null>(null);
  private readonly envio = new EnvioPendente<ReturnType<typeof valoresDoCurso>>();

  abrirCadastro(): void {
    if (this.gravando()) {
      return;
    }
    this.modo.set('criar');
    this.cursoEmEdicaoId.set(null);
    this.grupos.preparar(null);
    this.abrir('novo', CURSO_EM_BRANCO);
  }

  abrirEdicao(curso: CursoDto): void {
    if (this.gravando()) {
      return;
    }
    this.modo.set('editar');
    this.cursoEmEdicaoId.set(curso.id);
    this.grupos.preparar(curso.grupoAreaEnem);
    this.abrir(curso.id, valoresDoCurso(curso));
  }

  fechar(): void {
    if (!this.salvando()) {
      this.aberto.set(false);
    }
  }

  salvar(): void {
    this.limparRecusasDoSalvamento();
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const modo = this.modo();
    this.gravar('salvando', this.operacaoDeGravacao(modo), (result) =>
      this.concluirGravacao(result, modo),
    );
  }

  pedirRemocao(curso: CursoDto): void {
    if (this.gravando()) {
      return;
    }
    this.limparResultados();
    this.cursoParaRemover.set(curso);
    this.erroDaRemocao.set(null);
    this.confirmando.set(true);
  }

  removerConfirmado(): void {
    const curso = this.cursoParaRemover();
    if (curso === null) {
      return;
    }
    this.erroDaRemocao.set(null);
    this.gravar('removendo', this.api.remover(curso.id), (result) => {
      if (result.ok) {
        this.concluirRemocao(curso);
        return;
      }
      this.recusarRemocao(curso, result.problem);
    });
  }

  private gravar<T>(
    tipo: Escrita,
    operacao: Observable<ApiResult<T>>,
    aoConcluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) {
      return;
    }
    this.escrita.set(tipo);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      aoConcluir(result);
      this.escrita.set(null);
    });
  }

  private operacaoDeGravacao(modo: ModoFormulario): Observable<ApiResult<string | void>> {
    const valores = this.form.getRawValue();
    const chave = this.envio.contexto(valores);
    const id = this.cursoEmEdicaoId();
    return modo === 'criar'
      ? this.api.criar(comandoDeCriacao(valores), chave)
      : this.api.atualizar(id ?? '', comandoDeAtualizacao(id ?? '', valores), chave);
  }

  private concluirRemocao(curso: CursoDto): void {
    this.resultadoDaRemocao.set(`Curso ${curso.codigo} removido.`);
    this.notifications.success('Curso removido', curso.codigo);
    this.fecharConfirmacaoDaRemocao();
    this.recarregar();
  }

  private fecharConfirmacaoDaRemocao(): void {
    this.confirmando.set(false);
    this.cursoParaRemover.set(null);
  }

  private recusarRemocao(curso: CursoDto, problem: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problem).title;
    // Só a oferta viva bloqueia a remoção com 409: em vez de reexibir o texto, abre o drawer de
    // ofertas com as que a impedem. Qualquer outra recusa mantém a confirmação aberta.
    if (problem.code === REMOCAO_BLOQUEADA_POR_OFERTA_CODE) {
      this.resultadoDaRemocao.set(`Não foi possível remover o curso ${curso.codigo}.`);
      this.fecharConfirmacaoDaRemocao();
      this.ofertas.abrirPorBloqueio(curso, titulo);
      return;
    }
    this.erroDaRemocao.set(titulo);
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem, { title: titulo });
    }
  }

  private abrir(alvo: string, valores: ReturnType<typeof valoresDoCurso>): void {
    this.limparResultados();
    this.limparRecusasDoSalvamento();
    if (abrirNoFormulario(this.form, this.envio, alvo, valores)) {
      this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    }
    this.aberto.set(true);
  }

  private concluirGravacao(result: ApiResult<string | void>, modo: ModoFormulario): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    const criado = modo === 'criar';
    this.resultadoDoSalvamento.set(criado ? 'Curso criado.' : 'Curso atualizado.');
    this.notifications.success(criado ? 'Curso criado' : 'Curso atualizado');
    this.aberto.set(false);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private limparRecusasDoSalvamento(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
  }

  private limparResultados(): void {
    this.resultadoDaRemocao.set('');
    this.resultadoDoSalvamento.set('');
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.erro.set(aplicarRecusasDoProblema(problem, this.form, controleDoCampoDoServidor));
      return;
    }
    if (problem.code === CURSO_CODIGO_JA_EXISTE_CODE) {
      this.marcarCodigoJaExistente(problem);
      return;
    }
    this.aplicarFalhaGeral(problem);
  }

  private aplicarFalhaGeral(problem: ProblemDetails): void {
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem);
    }
  }

  /**
   * Curso.CodigoJaExiste sem `errors[]` (409) é ligado ao campo pelo código, para exibir o erro
   * junto dele; com causas, são elas que decidem o lugar.
   */
  private marcarCodigoJaExistente(problem: ProblemDetails): void {
    marcarRecusaDoServidor(
      this.form.controls.codigo,
      problem.code,
      this.problemI18n.resolve(problem).title,
    );
  }
}
