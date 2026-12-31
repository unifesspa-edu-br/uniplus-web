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
import {
  ReferenciaReservaDemograficaDto,
  ReservaDemograficaApi,
} from '@uniplus/shared-data/configuracao';
import { aguardarRecarga } from '../../shared/foco';
import {
  RESERVA_EM_BRANCO,
  ReservaForm,
  ValoresDaReserva,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeReserva,
  valoresDaReserva,
} from './reserva-demografica-form';
import { ReservaDemograficaStore } from './reserva-demografica.store';
import {
  type AndamentoDaEscrita,
  ROTULOS_PADRAO_DA_ESCRITA,
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';

type ModoFormulario = 'criar' | 'editar';
type Escrita = 'salvando' | 'removendo';

const CODIGO_CENSO_JA_EXISTE =
  'uniplus.configuracao.referencia_reserva_demografica.censo_ja_existe';

/**
 * Todas as escritas da tela de reserva demográfica: o formulário, o salvamento e a remoção com
 * confirmação. É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDasReservasDemograficas {
  private readonly api = inject(ReservaDemograficaApi);
  private readonly store = inject(ReservaDemograficaStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeReserva();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  private readonly emAndamento = signal<AndamentoDaEscrita | null>(null);
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly andamento = computed(() => (this.gravando() ? this.emAndamento() : null));

  readonly aberto = signal(false);
  readonly modo = signal<ModoFormulario>('criar');
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly idEmEdicao = signal<string | null>(null);
  private readonly referenciaParaRemover = signal<ReferenciaReservaDemograficaDto | null>(null);
  private readonly resultadoDaRemocao = signal('');
  private readonly envio = new EnvioPendente<ValoresDaReserva>();

  readonly titulo = computed(() =>
    this.modo() === 'criar' ? 'Novo censo' : 'Editar referência demográfica',
  );
  readonly mensagemDaConfirmacao = computed(() => {
    const referencia = this.referenciaParaRemover();
    return referencia
      ? `Deseja remover a referência demográfica do Censo ${referencia.censoReferencia}? A referência é removida (soft-delete) e mantida na trilha de auditoria. Edições e remoções não afetam processos já publicados — cópias congeladas em quadros de vagas (snapshot) permanecem.`
      : 'Confirma a remoção desta referência demográfica?';
  });
  /** Dentro do diálogo de remoção: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const referencia = this.referenciaParaRemover();
    if (referencia === null) return '';
    const motivo = this.erroDaRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a referência do Censo ${referencia.censoReferencia}`,
          `referência do Censo ${referencia.censoReferencia}`,
        )
      : '';
  });
  /** Dentro do drawer: o andamento, que só faz sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() => (this.salvando() ? 'Salvando referência.' : ''));
  /** Na página: a remoção concluída, anunciada quando o diálogo já não está aberto para dizê-la. */
  readonly anuncioDaPagina = computed(() => (this.confirmando() ? '' : this.resultadoDaRemocao()));

  abrirCadastro(): void {
    if (this.gravando()) return;
    this.preparar('criar', null, RESERVA_EM_BRANCO);
  }

  abrirEdicao(referencia: ReferenciaReservaDemograficaDto): void {
    if (this.gravando()) return;
    this.preparar('editar', referencia.id, valoresDaReserva(referencia));
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  /** Unicidade de Censo entre as referências ativas carregadas (feedback ao sair do campo). */
  verificarCensoDuplicado(): void {
    const controle = this.form.controls.censoReferencia;
    const censo = controle.value.trim();
    if (this.censoJaCadastrado(censo)) {
      controle.setErrors({ duplicado: true });
      controle.markAsTouched();
    } else if (controle.hasError('duplicado')) {
      controle.setErrors(null);
      controle.updateValueAndValidity({ emitEvent: false });
    }
  }

  pedirRemocao(referencia: ReferenciaReservaDemograficaDto): void {
    if (this.gravando()) return;
    this.resultadoDaRemocao.set('');
    this.erroDaRemocao.set(null);
    this.referenciaParaRemover.set(referencia);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.erro.set(null);
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const id = this.idEmEdicao();
    this.gravar('salvando', id, this.operacaoDeGravacao(id), (result) =>
      this.concluirSalvamento(result),
    );
  }

  removerConfirmado(): void {
    const referencia = this.referenciaParaRemover();
    if (referencia === null) return;
    this.erroDaRemocao.set(null);
    this.gravar('removendo', referencia.id, this.api.remover(referencia.id), (result) =>
      this.concluirRemocao(referencia, result),
    );
  }

  private censoJaCadastrado(censo: string): boolean {
    return (
      censo.length > 0 &&
      this.store
        .referencias()
        .some((ref) => ref.censoReferencia === censo && ref.id !== this.idEmEdicao())
    );
  }

  private preparar(modo: ModoFormulario, id: string | null, valores: ValoresDaReserva): void {
    this.modo.set(modo);
    this.idEmEdicao.set(id);
    const pendente = this.envio.abrir(id ?? 'novo');
    this.form.reset(pendente ?? valores);
    this.travarOsCampos();
    this.erro.set(pendente === null ? null : AVISO_DO_ENVIO_PENDENTE);
    this.aberto.set(true);
  }

  private operacaoDeGravacao(id: string | null): Observable<ApiResult<string | void>> {
    const valores = this.form.getRawValue();
    const chave = this.envio.contexto(valores);
    return id === null
      ? this.api.criar(comandoDeCriacao(valores), chave)
      : this.api.atualizar(id, comandoDeAtualizacao(id, valores), chave);
  }

  private gravar<T>(
    tipo: Escrita,
    id: string | null,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    this.emAndamento.set(id === null ? null : { id, rotulo: ROTULOS_PADRAO_DA_ESCRITA[tipo] });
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
      this.modo() === 'criar' ? 'Referência criada' : 'Referência atualizada',
    );
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(
    referencia: ReferenciaReservaDemograficaDto,
    result: ApiResult<void>,
  ): void {
    if (!result.ok) {
      this.recusarRemocao(result.problem);
      return;
    }
    this.resultadoDaRemocao.set(`Referência do Censo ${referencia.censoReferencia} removida.`);
    this.notifications.success('Referência removida', referencia.censoReferencia);
    this.confirmando.set(false);
    this.referenciaParaRemover.set(null);
    this.recarregar();
  }

  private recusarRemocao(problem: ProblemDetails): void {
    this.erroDaRemocao.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem, {
        title: 'Não foi possível remover a referência',
      });
    }
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
      return;
    }
    if (problem.code === CODIGO_CENSO_JA_EXISTE) {
      this.marcarCampo('censoReferencia', problem.code, this.problemI18n.resolve(problem).title);
      return;
    }
    this.aplicarFalhaGeral(problem);
  }

  private aplicarFalhaGeral(problem: ProblemDetails): void {
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  /** Um campo desabilitado não pode ser corrigido nem fica inválido: a recusa dele vai à área geral. */
  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    const campoHabilitado = (campo: string): keyof ReservaForm | null => {
      const nome = controleDoCampoDoServidor(campo);
      return nome !== null && this.form.controls[nome].enabled ? nome : null;
    };
    this.erro.set(aplicarRecusasDoProblema(problem, this.form, campoHabilitado));
  }

  /** Um campo desabilitado não pode ser corrigido nem fica inválido: a recusa vira mensagem geral. */
  private marcarCampo(nome: keyof ReservaForm, code: string, message: string): void {
    const controle = this.form.controls[nome];
    if (controle.disabled) {
      this.erro.set(message);
      return;
    }
    marcarRecusaDoServidor(controle, code, message);
  }

  /** O envio sem desfecho trava o formulário; o censo de uma referência existente não muda. */
  private travarOsCampos(): void {
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (this.envio.aguardandoReenvio()) return;
    if (this.modo() === 'editar') this.form.controls.censoReferencia.disable();
    else this.form.controls.censoReferencia.enable();
  }
}
