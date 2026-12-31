import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  textoDaRecusaOuTitulo,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { InstituicaoApi, InstituicaoDto } from '@uniplus/shared-data/organizacao';
import {
  ehErroDeEndereco,
  recusasDoEndereco,
  semAsRecusasDoEndereco,
  textoDasRecusasDoEndereco,
} from '../../shared/endereco';
import { aguardarRecarga } from '../../shared/foco';
import {
  INSTITUICAO_JA_EXISTE_CODE,
  INSTITUICAO_NAO_ENCONTRADA_CODE,
  UNIDADE_RAIZ_INVALIDA_CODES,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeInstituicao,
  valoresDaInstituicao,
  valoresEmBrancoDaInstituicao,
} from './instituicao-form';
import { InstituicaoStore } from './instituicao.store';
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

/**
 * Mensagem do alerta quando o backend recusa uma segunda criação (409 singleton).
 */
const SINGLETON_CONFLITO_MSG =
  'Já existe uma instituição cadastrada nesta instância da plataforma. ' +
  'Para criar uma nova, primeiro remova a existente.';

/** Recusas que dizem que a tela mostra um estado que o servidor já não tem: a leitura é refeita. */
const DIVERGENCIAS_DO_ESTADO_DA_TELA: ReadonlySet<string> = new Set([
  INSTITUICAO_JA_EXISTE_CODE,
  INSTITUICAO_NAO_ENCONTRADA_CODE,
]);

type Escrita = 'salvando' | 'removendo';
type ModoFormulario = 'criar' | 'editar';

/**
 * As escritas da Instituição: o formulário de cadastro e edição (abertura, validação, recusas do
 * servidor) e a remoção com confirmação. Salvar e remover compartilham um só indicador, então
 * enquanto uma escrita está em curso a outra não parte.
 */
@Injectable()
export class EdicaoDaInstituicao {
  private readonly api = inject(InstituicaoApi);
  private readonly store = inject(InstituicaoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeInstituicao();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Inclui a espera pela recarga: a tela só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');

  readonly aberto = signal(false);
  readonly modo = signal<ModoFormulario>('criar');
  readonly erro = signal<string | null>(null);
  readonly erroDoEndereco = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly instituicaoParaRemover = signal<InstituicaoDto | null>(null);
  private readonly instituicaoEmEdicao = signal<InstituicaoDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultado = signal('');
  private readonly envio = new EnvioPendente<ReturnType<typeof valoresDaInstituicao>>();

  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando instituição.' : this.recusaDoSalvamento(),
  );
  /** Dentro do diálogo de remoção: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const instituicao = this.instituicaoParaRemover();
    if (instituicao === null) {
      return '';
    }
    const motivo = this.erroDaRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a instituição ${instituicao.sigla}`,
          `instituição ${instituicao.sigla}`,
        )
      : '';
  });
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto() ? '' : this.resultado(),
  );

  constructor() {
    this.form.controls.endereco.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.erroDoEndereco.set(null));
  }

  abrirCadastro(): void {
    this.abrirFormulario('criar', null);
  }

  abrirEdicao(instituicao: InstituicaoDto): void {
    this.abrirFormulario('editar', instituicao);
  }

  fechar(): void {
    if (!this.salvando()) {
      this.aberto.set(false);
    }
  }

  /** Pede a confirmação para remover a instituição que está no formulário. */
  pedirRemocao(): void {
    const instituicao = this.instituicaoEmEdicao();
    if (instituicao === null || this.gravando()) {
      return;
    }
    this.resultado.set('');
    this.erroDaRemocao.set(null);
    this.instituicaoParaRemover.set(instituicao);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.limparRecusasDoFormulario();
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const modo = this.modo();
    this.gravar('salvando', this.operacaoDeGravacao(), (result) =>
      this.concluirSalvamento(result, modo),
    );
  }

  removerConfirmado(): void {
    const instituicao = this.instituicaoParaRemover();
    if (instituicao === null) {
      return;
    }
    this.erroDaRemocao.set(null);
    this.gravar('removendo', this.api.remover(instituicao.id), (result) =>
      this.concluirRemocao(instituicao, result),
    );
  }

  private abrirFormulario(modo: ModoFormulario, instituicao: InstituicaoDto | null): void {
    if (this.gravando()) {
      return;
    }
    this.resultado.set('');
    this.modo.set(modo);
    this.instituicaoEmEdicao.set(instituicao);
    const valores =
      instituicao === null ? valoresEmBrancoDaInstituicao() : valoresDaInstituicao(instituicao);
    const pendente = abrirNoFormulario(this.form, this.envio, instituicao?.id ?? 'novo', valores);
    this.limparRecusasDoFormulario();
    if (pendente) this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    this.aberto.set(true);
  }

  private limparRecusasDoFormulario(): void {
    this.erro.set(null);
    this.erroDoEndereco.set(null);
    this.recusaDoSalvamento.set('');
  }

  private operacaoDeGravacao(): Observable<ApiResult<string | void>> {
    const existente = this.instituicaoEmEdicao();
    const contexto = this.envio.contexto(this.form.getRawValue());
    return existente === null
      ? this.api.criar(comandoDeCriacao(this.form), contexto)
      : this.api.atualizar(existente.id, comandoDeAtualizacao(existente.id, this.form), contexto);
  }

  private gravar<T>(
    tipo: Escrita,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) {
      return;
    }
    this.escrita.set(tipo);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      concluir(result);
      this.escrita.set(null);
    });
  }

  private concluirSalvamento(result: ApiResult<string | void>, modo: ModoFormulario): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    const criada = modo === 'criar';
    this.resultado.set(criada ? 'Instituição criada.' : 'Instituição atualizada.');
    this.notifications.success(criada ? 'Instituição criada' : 'Instituição atualizada');
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(instituicao: InstituicaoDto, result: ApiResult<void>): void {
    if (!result.ok) {
      this.recusarRemocao(instituicao, result.problem);
      return;
    }
    this.resultado.set(`Instituição ${instituicao.sigla} removida.`);
    this.notifications.success('Instituição removida', instituicao.sigla);
    this.encerrarRemocao();
  }

  private recusarRemocao(instituicao: InstituicaoDto, problem: ProblemDetails): void {
    if (problem.status === STATUS_HTTP.NAO_ENCONTRADO) {
      this.tratarComoJaRemovida(instituicao, problem);
      return;
    }
    const titulo = this.problemI18n.resolve(problem).title;
    this.erroDaRemocao.set(textoDaRecusaOuTitulo(problem, titulo));
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem, { title: titulo });
    }
  }

  /** O 404 diz que a instituição já saiu: fecha tudo e o aviso leva as causas que a API deu. */
  private tratarComoJaRemovida(instituicao: InstituicaoDto, problem: ProblemDetails): void {
    this.resultado.set(`Instituição ${instituicao.sigla} já havia sido removida.`);
    this.notifications.info(
      'Instituição já removida',
      textoDaRecusaOuTitulo(problem, instituicao.sigla),
    );
    this.encerrarRemocao();
  }

  /** Fecha o diálogo e o formulário e lê de novo, para a tela refletir que não há instituição. */
  private encerrarRemocao(): void {
    this.confirmando.set(false);
    this.instituicaoParaRemover.set(null);
    this.aberto.set(false);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  /**
   * Cada recusa vai ao lugar a que pertence: o campo (causas da API ou unidade raiz), o bloco do
   * endereço, ou o alerta do formulário (segunda criação e as demais falhas, entre elas o 409 de
   * processamento da chave, que não diz nada de campo). Com causas abaixo de 500, elas
   * decidem o lugar e o título não aparece.
   */
  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
    } else if (UNIDADE_RAIZ_INVALIDA_CODES.has(problem.code)) {
      this.marcarUnidadeRaizInvalida(problem);
    } else if (ehErroDeEndereco(problem.code)) {
      this.erroDoEndereco.set(this.problemI18n.resolve(problem).title);
    } else {
      this.recusarNoAlerta(problem);
    }
    this.acompanharAFalha(problem);
  }

  private marcarUnidadeRaizInvalida(problem: ProblemDetails): void {
    marcarRecusaDoServidor(
      this.form.controls['unidadeRaizId'],
      problem.code,
      this.problemI18n.resolve(problem).title,
    );
  }

  private recusarNoAlerta(problem: ProblemDetails): void {
    this.erro.set(
      problem.code === INSTITUICAO_JA_EXISTE_CODE
        ? SINGLETON_CONFLITO_MSG
        : this.problemI18n.resolve(problem).title,
    );
  }

  /** A falha do servidor também vai à notificação; a que diz que a tela está defasada relê. */
  private acompanharAFalha(problem: ProblemDetails): void {
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem);
    }
    if (DIVERGENCIAS_DO_ESTADO_DA_TELA.has(problem.code)) {
      this.recarregar();
    }
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erroDoEndereco.set(textoDasRecusasDoEndereco(recusasDoEndereco(problem)));
    const semEndereco = semAsRecusasDoEndereco(problem);
    this.erro.set(aplicarRecusasDoProblema(semEndereco, this.form, controleDoCampoDoServidor));
  }
}
