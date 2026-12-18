import { AbrangenciaCodigo } from '@uniplus/shared-data/configuracao';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CalendarioDiasUteisApi, CalendarioDiasUteisDto } from '@uniplus/shared-data/configuracao';
import { aguardarRecarga } from '../../shared/foco';
import { PARA_SIGLA, DATA_DUPLICADA_MESSAGE } from './calendario-dias-uteis.util';
import { CalendarioStore } from './calendario.store';
import {
  aplicarAbrangencia,
  comandoDoDiaNaoUtil,
  controleDoDiaNoServidor,
  criarGrupoDeDiaNaoUtil,
  type GrupoDoDia,
} from './dia-nao-util-form';
import { aplicarPoliticaDaFalha, marcarCausasDoCalendario, semCausas } from './falha-do-calendario';
import { SelecaoDoDia } from './selecao-do-dia';
import { motivoParaNaoIncluirDia } from './cobertura-do-calendario';
import { descartarRecusasDoServidor } from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

type DadosDoDia = ReturnType<GrupoDoDia['getRawValue']>;

const ORIENTACAO_DA_DUPLICIDADE =
  'Escolha outra abrangência ou região, ou cancele para manter o que já está cadastrado.';

/**
 * A escrita do detalhe: a inclusão de um dia não útil no calendário aberto. Dona do formulário do
 * diálogo e do indicador de gravação, então uma inclusão impede a outra.
 */
@Injectable()
export class EdicaoDosDiasNaoUteis {
  private readonly api = inject(CalendarioDiasUteisApi);
  private readonly store = inject(CalendarioStore);
  private readonly selecao = inject(SelecaoDoDia);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarGrupoDeDiaNaoUtil();
  readonly aberto = signal(false);
  readonly bloqueio = computed(() => {
    const dia = this.selecao.dia();
    return dia ? motivoParaNaoIncluirDia(this.store.cobertura(), dia.data) : null;
  });
  private readonly escrita = signal(false);
  readonly salvando = this.escrita.asReadonly();
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Inclui a espera pela recarga: o calendário só reflete a inclusão quando ela termina. */
  readonly gravando = computed(() => this.escrita() || this.recarga.aguardando());
  /** A recusa que vale para o formulário inteiro, sem campo próprio onde caber. */
  readonly erro = signal<string | null>(null);
  private readonly recusa = signal('');
  /** Um envio por dia do calendário aberto: reabrir o mesmo dia retoma o envio sem desfecho. */
  private readonly envio = new EnvioPendente<DadosDoDia>();

  /** Dentro do diálogo: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncio = computed(() =>
    this.salvando() ? 'Adicionando o dia não útil.' : this.recusa(),
  );

  constructor() {
    // A recusa vale para o que foi enviado: editar o formulário a tira da tela.
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.erro.set(null));
  }

  /** A data vem do dia clicado na grade e não se edita: o campo fica à vista como contexto. */
  abrirCadastro(): void {
    if (this.salvando() || this.bloqueio()) {
      return;
    }
    const data = this.selecao.dia()?.data ?? '';
    const pendente = this.envio.abrir(`${this.store.calendarioId()}|${data}`);
    this.reiniciar();
    this.form.controls.data.setValue(data);
    if (pendente !== null) this.retomarEnvio(pendente);
    this.travarOsCampos();
    this.aberto.set(true);
  }

  /** Os dados do envio sem desfecho voltam como foram: a abrangência primeiro, que ajusta as regras. */
  private retomarEnvio(pendente: DadosDoDia): void {
    this.form.controls.abrangencia.setValue(pendente.abrangencia);
    aplicarAbrangencia(this.form);
    this.form.reset(pendente);
    this.erro.set(AVISO_DO_ENVIO_PENDENTE);
  }

  /** Com envio sem desfecho, o formulário inteiro; sem, só a data, que vem do dia clicado. */
  private travarOsCampos(): void {
    travarEnquantoAguardaReenvio(this.form, this.envio);
    this.form.controls.data.disable({ emitEvent: false });
  }

  fechar(): void {
    if (!this.salvando()) {
      this.aberto.set(false);
    }
  }

  /** `reset` devolve os valores, não os validadores: o da abrangência municipal é reposto por ela. */
  reiniciar(): void {
    this.erro.set(null);
    this.recusa.set('');
    this.form.reset({
      data: '',
      abrangencia: AbrangenciaCodigo.ESTADUAL,
      codigoMunicipio: '',
      uf: PARA_SIGLA,
      descricao: '',
      municipioNome: null,
      municipioUf: null,
    });
    aplicarAbrangencia(this.form);
  }

  salvar(): void {
    this.erro.set(null);
    this.recusa.set('');
    descartarRecusasDoServidor(this.form);
    // A tela do campo reavalia os erros por evento do grupo, e o descarte não emite.
    this.form.updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const comando = comandoDoDiaNaoUtil(this.form);
    if (comando === null) return;
    const contexto = this.envio.contexto(this.form.getRawValue());
    this.gravar(this.api.criaNovaData(this.store.calendarioId(), comando, contexto));
  }

  private gravar(operacao: Observable<ApiResult<CalendarioDiasUteisDto | void>>): void {
    if (this.escrita()) {
      return;
    }
    this.escrita.set(true);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      this.concluir(result);
      this.escrita.set(false);
    });
  }

  private concluir(result: ApiResult<CalendarioDiasUteisDto | void>): void {
    this.envio.concluir(result);
    this.travarOsCampos();
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusa.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    this.notifications.success('Dia não útil adicionado');
    this.aberto.set(false);
    this.selecao.fecharPainel();
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private aplicarFalha(problem: ProblemDetails): void {
    const falha = aplicarPoliticaDaFalha(problem, this.notifications);
    const geral = marcarCausasDoCalendario(problem, (campo) => this.controleNoServidor(campo));
    this.erro.set(this.textoDaRecusa(problem, falha.dataDuplicada, geral));
  }

  /** A data vem do dia clicado e não se edita aqui: a causa dela vai ao alerta. */
  private controleNoServidor(campo: string): AbstractControl | null {
    const controle = controleDoDiaNoServidor(this.form, campo);
    return controle === this.form.controls.data ? null : controle;
  }

  /**
   * Na duplicidade, a data não tem campo onde ser corrigida: o alerta traz a causa e diz o que ainda
   * dá para mudar, para a tentativa seguinte ser diferente. O título só entra sem causa nenhuma.
   */
  private textoDaRecusa(
    problem: ProblemDetails,
    dataDuplicada: boolean,
    geral: string | null,
  ): string | null {
    if (dataDuplicada) {
      return `${geral ?? DATA_DUPLICADA_MESSAGE} ${ORIENTACAO_DA_DUPLICIDADE}`;
    }
    return geral ?? (semCausas(problem) ? this.problemI18n.resolve(problem).title : null);
  }
}
