import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  distribuirCausas,
  textoDasCausas,
  textoDaRecusaOuTitulo,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { OfertaCursoDto, OfertasCursoApi } from '@uniplus/shared-data/configuracao';
import { aguardarRecarga } from '../../shared/foco';
import {
  OFERTA_EM_BRANCO,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  controleDoCodigoDoServidor,
  criarFormularioDeOferta,
  valoresDaOferta,
} from './oferta-curso-form';
import { OfertasCursoStore } from './ofertas-curso.store';
import { acompanharRegrasDaOferta } from './regras-do-formulario-da-oferta';
import { VinculosDaOferta } from './vinculos-da-oferta';
import {
  validarParaEnvio,
  marcarCausasNoControle,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

type ModoFormulario = 'criar' | 'editar';

type Escrita = 'salvando' | 'removendo';

/**
 * As escritas de oferta de curso: o formulário de cadastro e edição (abertura, validação e recusas
 * do servidor) e a remoção com confirmação. Salvar e remover compartilham um só indicador, então
 * enquanto uma escrita está em curso a outra não parte.
 */
@Injectable()
export class EdicaoDasOfertasCurso {
  private readonly api = inject(OfertasCursoApi);
  private readonly store = inject(OfertasCursoStore);
  private readonly vinculos = inject(VinculosDaOferta);
  private readonly destroyRef = inject(DestroyRef);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  readonly form = criarFormularioDeOferta();
  readonly modo = signal<ModoFormulario>('criar');
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  readonly titulo = computed(() =>
    this.modo() === 'criar' ? 'Nova oferta de curso' : 'Editar oferta de curso',
  );
  private readonly ofertaEmEdicao = signal<OfertaCursoDto | null>(null);
  private readonly acompanhamento = acompanharRegrasDaOferta(this.form, this.ofertaEmEdicao);
  readonly regras = this.acompanhamento.regras;
  readonly vinculosDoFormulario = this.vinculos.doFormulario(
    this.acompanhamento.escolhidos,
    this.ofertaEmEdicao,
  );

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

  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly ofertaParaRemover = signal<OfertaCursoDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultadoDoSalvamento = signal('');
  private readonly resultadoDaRemocao = signal('');
  private readonly envio = new EnvioPendente<ReturnType<typeof valoresDaOferta>>();

  /** Dentro do diálogo de remoção: a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const oferta = this.ofertaParaRemover();
    if (oferta === null) {
      return '';
    }
    const nome = this.vinculos.rotuloCompletoDoCurso(oferta.cursoId);
    const motivo = this.erroDaRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a oferta de curso ${nome}`,
          `oferta de curso ${nome}`,
        )
      : '';
  });
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando oferta de curso.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto()
      ? ''
      : this.resultadoDaRemocao() || this.resultadoDoSalvamento(),
  );

  readonly mensagemDaConfirmacao = computed(() => {
    const oferta = this.ofertaParaRemover();
    return oferta
      ? `Deseja remover esta oferta (${this.vinculos.rotuloCompletoDoCurso(oferta.cursoId)})? A remoção é lógica (soft-delete). Cópias já congeladas em quadros de vagas de processos publicados não são afetadas.`
      : 'Deseja remover esta oferta de curso?';
  });

  abrirCadastro(): void {
    if (this.gravando()) {
      return;
    }
    this.modo.set('criar');
    this.ofertaEmEdicao.set(null);
    this.vinculos.carregarUnidades();
    this.abrir('novo', OFERTA_EM_BRANCO);
  }

  abrirEdicao(oferta: OfertaCursoDto): void {
    if (this.gravando()) {
      return;
    }
    this.modo.set('editar');
    this.ofertaEmEdicao.set(oferta);
    this.abrir(oferta.id, valoresDaOferta(oferta));
  }

  fechar(): void {
    if (!this.salvando()) {
      this.aberto.set(false);
    }
  }

  salvar(): void {
    this.limparRecusasDoEnvio();
    if (!validarParaEnvio(this.form)) return;
    const modo = this.modo();
    this.gravar('salvando', this.requisicaoDeSalvamento(), (result) =>
      this.concluirGravacao(result, modo),
    );
  }

  private requisicaoDeSalvamento(): Observable<ApiResult<string | void>> {
    const valores = this.form.getRawValue();
    const chave = this.envio.contexto(valores);
    const oferta = this.ofertaEmEdicao();
    return oferta === null
      ? this.api.criar(comandoDeCriacao(valores), chave)
      : this.api.atualizar(oferta.id, comandoDeAtualizacao(oferta.id, valores), chave);
  }

  pedirRemocao(oferta: OfertaCursoDto): void {
    if (this.gravando()) {
      return;
    }
    this.limparResultados();
    this.ofertaParaRemover.set(oferta);
    this.erroDaRemocao.set(null);
    this.confirmando.set(true);
  }

  removerConfirmado(): void {
    const oferta = this.ofertaParaRemover();
    if (oferta === null) {
      return;
    }
    this.erroDaRemocao.set(null);
    this.gravar('removendo', this.api.remover(oferta.id), (result) => {
      if (result.ok) {
        this.concluirRemocao(oferta);
        return;
      }
      this.recusarRemocao(result.problem);
    });
  }

  /** Os três vínculos escolhem-se na criação e ficam fixos na edição (ADR-0066). */
  private alternarVinculos(editaveis: boolean): void {
    const { cursoId, localOfertaId, unidadeOfertanteOrigemId } = this.form.controls;
    for (const controle of [cursoId, localOfertaId, unidadeOfertanteOrigemId]) {
      if (editaveis) {
        controle.enable();
      } else {
        controle.disable();
      }
    }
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

  private concluirRemocao(oferta: OfertaCursoDto): void {
    const nome = this.vinculos.rotuloCompletoDoCurso(oferta.cursoId);
    this.resultadoDaRemocao.set(`Oferta de curso ${nome} removida.`);
    this.notifications.success('Oferta de curso removida');
    this.confirmando.set(false);
    this.ofertaParaRemover.set(null);
    this.recarregar();
  }

  private recusarRemocao(problem: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problem).title;
    this.erroDaRemocao.set(textoDaRecusaOuTitulo(problem, titulo));
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem, { title: titulo });
    }
  }

  private limparRecusasDoEnvio(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
  }

  private abrir(alvo: string, valores: ReturnType<typeof valoresDaOferta>): void {
    this.limparResultados();
    this.limparRecusasDoEnvio();
    if (abrirNoFormulario(this.form, this.envio, alvo, valores)) {
      this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    }
    this.travarOsCampos();
    this.aberto.set(true);
  }

  /** O envio pendente trava o formulário; fora dele, os vínculos são editáveis só na criação. */
  private travarOsCampos(): void {
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!this.envio.aguardandoReenvio()) this.alternarVinculos(this.modo() === 'criar');
  }

  private concluirGravacao(result: ApiResult<string | void>, modo: ModoFormulario): void {
    this.envio.concluir(result);
    this.travarOsCampos();
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    const desfecho = modo === 'criar' ? 'Oferta de curso criada' : 'Oferta de curso atualizada';
    this.resultadoDoSalvamento.set(`${desfecho}.`);
    this.notifications.success(desfecho);
    this.aberto.set(false);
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
   * As causas abaixo de 500 marcam os campos delas; as da falha do servidor não aparecem. Só a recusa sem causas pode ser ligada a
   * um campo pelo código. A área geral fica com as causas que a tela não tem onde marcar. Sem campo
   * marcado, a recusa vai inteira à área geral.
   */
  private aplicarFalha(problem: ProblemDetails): void {
    const causas = temCausasDeRecusa(problem) ? problem.errors : undefined;
    const { porCampo, gerais } = distribuirCausas(causas, controleDoCampoDoServidor);
    porCampo.forEach((causas, nome) =>
      marcarCausasNoControle(this.form.controls[nome], causas, problem),
    );
    const geral = textoDasCausas(gerais);
    if (porCampo.size > 0 || (causas === undefined && this.marcouCampoDoCodigo(problem))) {
      this.erro.set(geral);
    } else {
      this.recusarSemCampo(problem, geral);
    }
  }

  private recusarSemCampo(problem: ProblemDetails, geral: string | null): void {
    this.erro.set(geral ?? this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem);
    }
  }

  /**
   * Marca o campo que o código da recusa sem causas aponta; diz se o código liga a recusa a algum
   * campo. Com causas, quem diz o campo são elas.
   */
  private marcouCampoDoCodigo(problem: ProblemDetails): boolean {
    const campo = controleDoCodigoDoServidor(problem.code);
    if (campo === null) return false;
    marcarRecusaDoServidor(
      this.form.controls[campo],
      problem.code,
      this.problemI18n.resolve(problem).title,
    );
    return true;
  }
}
