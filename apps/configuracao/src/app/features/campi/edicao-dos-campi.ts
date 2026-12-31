import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CampiApi, CampusDto } from '@uniplus/shared-data/configuracao';
import {
  ehErroDeEndereco,
  recusasDoEndereco,
  semAsRecusasDoEndereco,
  textoDasRecusasDoEndereco,
  limparPendenciaDaCidadeAoPreencher,
  pendenciaDaCidade,
} from '../../shared/endereco';
import { CampiStore } from './campi.store';
import {
  CAMPUS_EM_BRANCO,
  CAMPUS_SIGLA_JA_EXISTE_CODE,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeCampus,
  valoresDoCampus,
} from './campus-form';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import { aguardarRecarga } from '../../shared/foco';

type ModoFormulario = 'criar' | 'editar';

type Escrita = 'salvando' | 'removendo';

/**
 * As escritas de campus: o formulário de cadastro e edição (abertura, validação, recusas do
 * servidor) e a remoção com confirmação. Salvar e remover compartilham um só indicador, então
 * enquanto uma escrita está em curso a outra não parte.
 */
@Injectable()
export class EdicaoDosCampi {
  private readonly api = inject(CampiApi);
  private readonly store = inject(CampiStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeCampus();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Há escrita em curso ou a lista ainda não refletiu o que foi gravado: outra não parte. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  /** A lista está sendo relida depois de uma gravação. */
  readonly atualizando = this.recarga.aguardando;
  /** O formulário está sendo enviado. */
  readonly salvando = computed(() => this.escrita() === 'salvando');
  /** Uma remoção está em curso; o formulário não foi enviado. */
  readonly removendo = computed(() => this.escrita() === 'removendo');
  /** Dentro do diálogo de remoção: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const campus = this.campusParaRemover();
    if (campus === null) {
      return '';
    }
    const motivo = this.erroDaRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover o campus ${campus.sigla}`,
          `campus ${campus.sigla}`,
        )
      : '';
  });
  /** Na página: a remoção concluída, anunciada quando o diálogo já não está aberto para dizê-lo. */
  readonly anuncioDaPagina = computed(() => (this.confirmando() ? '' : this.resultadoDaRemocao()));
  readonly aberto = signal(false);
  readonly modo = signal<ModoFormulario>('criar');
  readonly erro = signal<string | null>(null);
  readonly erroDoEndereco = signal<string | null>(null);
  readonly titulo = computed(() => (this.modo() === 'criar' ? 'Novo campus' : 'Editar campus'));

  private readonly resultadoDaRemocao = signal('');
  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  readonly campusParaRemover = signal<CampusDto | null>(null);
  readonly mensagemDaConfirmacao = computed(() => {
    const campus = this.campusParaRemover();
    return campus
      ? `Deseja remover ${campus.sigla}? A remoção é lógica (soft-delete) e preserva o histórico.`
      : 'Deseja remover este campus?';
  });

  private readonly campusEmEdicaoId = signal<string | null>(null);
  private readonly envio = new EnvioPendente<ReturnType<typeof valoresDoCampus>>();

  constructor() {
    limparPendenciaDaCidadeAoPreencher(
      this.form.controls.endereco,
      this.erroDoEndereco,
      this.destroyRef,
    );
  }

  abrirCadastro(): void {
    if (this.gravando()) {
      return;
    }
    this.modo.set('criar');
    this.campusEmEdicaoId.set(null);
    this.abrir('novo', CAMPUS_EM_BRANCO);
  }

  abrirEdicao(campus: CampusDto): void {
    if (this.gravando()) {
      return;
    }
    this.modo.set('editar');
    this.campusEmEdicaoId.set(campus.id);
    this.abrir(campus.id, valoresDoCampus(campus));
  }

  fechar(): void {
    this.aberto.set(false);
  }

  salvar(): void {
    this.limparMensagensDeErro();
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.recusarFormularioInvalido();
      return;
    }
    this.gravar('salvando', this.operacaoDeGravacao(), (result) => this.concluirGravacao(result));
  }

  pedirRemocao(campus: CampusDto): void {
    if (this.gravando()) {
      return;
    }
    this.resultadoDaRemocao.set('');
    this.erroDaRemocao.set(null);
    this.campusParaRemover.set(campus);
    this.confirmando.set(true);
  }

  removerConfirmado(): void {
    const campus = this.campusParaRemover();
    if (campus === null) {
      return;
    }
    this.erroDaRemocao.set(null);
    this.gravar('removendo', this.api.remover(campus.id), (result) =>
      this.concluirRemocao(campus, result),
    );
  }

  private concluirRemocao(campus: CampusDto, result: ApiResult<void>): void {
    if (!result.ok) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      this.erroDaRemocao.set(titulo);
      if (result.problem.status >= 500) {
        this.notifications.errorFromProblem(result.problem, { title: titulo });
      }
      return;
    }
    this.resultadoDaRemocao.set(`Campus ${campus.sigla} removido.`);
    this.notifications.success('Campus removido', campus.sigla);
    this.confirmando.set(false);
    this.campusParaRemover.set(null);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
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

  private abrir(alvo: string, valores: ReturnType<typeof valoresDoCampus>): void {
    this.limparMensagensDeErro();
    if (abrirNoFormulario(this.form, this.envio, alvo, valores)) {
      this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    }
    this.aberto.set(true);
  }

  private limparMensagensDeErro(): void {
    this.erro.set(null);
    this.erroDoEndereco.set(null);
  }

  private operacaoDeGravacao(): Observable<ApiResult<string | void>> {
    const valores = this.form.getRawValue();
    const chave = this.envio.contexto(valores);
    const id = this.campusEmEdicaoId();
    return this.modo() === 'criar'
      ? this.api.criar(comandoDeCriacao(valores), chave)
      : this.api.atualizar(id ?? '', comandoDeAtualizacao(id ?? '', valores), chave);
  }

  private recusarFormularioInvalido(): void {
    this.form.markAllAsTouched();
    this.erroDoEndereco.set(pendenciaDaCidade(this.form.controls.endereco, 'o campus'));
  }

  private concluirGravacao(result: ApiResult<string | void>): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      return;
    }
    this.notifications.success(this.modo() === 'criar' ? 'Campus criado' : 'Campus atualizado');
    this.aberto.set(false);
    this.erroDoEndereco.set(null);
    this.recarregar();
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
      return;
    }
    this.aplicarFalhaSemErroDeCampo(problem);
  }

  private aplicarFalhaSemErroDeCampo(problem: ProblemDetails): void {
    if (ehErroDeEndereco(problem.code)) {
      this.erroDoEndereco.set(this.problemI18n.resolve(problem).title);
      this.erro.set(null);
      return;
    }
    if (problem.code === CAMPUS_SIGLA_JA_EXISTE_CODE) {
      this.marcarSiglaJaExistente(problem);
      return;
    }
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem);
    }
  }

  /** A duplicidade sem `errors[]` (409) vai ao campo da sigla pelo código. */
  private marcarSiglaJaExistente(problem: ProblemDetails): void {
    const sigla = this.form.controls.sigla;
    marcarRecusaDoServidor(sigla, problem.code, this.problemI18n.resolve(problem).title);
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erroDoEndereco.set(textoDasRecusasDoEndereco(recusasDoEndereco(problem)));
    const semEndereco = semAsRecusasDoEndereco(problem);
    this.erro.set(aplicarRecusasDoProblema(semEndereco, this.form, controleDoCampoDoServidor));
  }
}
