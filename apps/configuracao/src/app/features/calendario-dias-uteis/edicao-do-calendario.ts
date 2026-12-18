import { DATA_DUPLICADA_NO_CALENDARIO_CODE } from './calendario-dias-uteis.util';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, distinctUntilChanged, merge, skip, startWith, take } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CalendarioDiasUteisApi,
  type CalendarioDiasUteisDto,
} from '@uniplus/shared-data/configuracao';
import {
  descartarRecusasDoServidor,
  descartarRecusasDoServidorPorCodigo,
} from '../../shared/formulario';
import {
  CalendarioForm,
  comandoDeCriacaoDoCalendario,
  controleDoCabecalho,
  criarFormularioDeCalendario,
} from './calendario-form';
import {
  controleDoDiaNoServidor,
  criarGrupoDeDiaNaoUtil,
  grupoDeDiaCopiado,
  GrupoDoDia,
  indiceDoDiaNoServidor,
} from './dia-nao-util-form';
import { aplicarPoliticaDaFalha, marcarCausasDoCalendario, semCausas } from './falha-do-calendario';
import {
  EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

export const SEM_DIA_NAO_UTIL = 'Ao menos um dia não útil é obrigatório';
const ROTA_DA_LISTA = '/calendario-dias-uteis';
const DUPLICIDADE: ReadonlySet<string> = new Set([DATA_DUPLICADA_NO_CALENDARIO_CODE]);

/**
 * A escrita da tela de novo calendário: o formulário com os dias, a criação e o estado dela.
 * Enquanto a criação corre, uma segunda não parte.
 */
@Injectable()
export class EdicaoDoCalendario {
  private readonly api = inject(CalendarioDiasUteisApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly form: FormGroup<CalendarioForm> = criarFormularioDeCalendario();
  private readonly escrita = signal(false);
  readonly salvando = this.escrita.asReadonly();
  readonly erro = signal<string | null>(null);
  private readonly recusa = signal('');
  private copiado = false;
  /** A tela abre sempre um calendário novo: o envio sem desfecho fica preso a ela. */
  private readonly envio = new EnvioPendente<
    ReturnType<EdicaoDoCalendario['form']['getRawValue']>
  >();
  readonly aguardandoReenvio = this.envio.aguardandoReenvio;

  /** Dentro do formulário: o andamento e a recusa, que só fazem sentido enquanto ele está na tela. */
  readonly anuncio = computed(() => (this.salvando() ? 'Criando o calendário.' : this.recusa()));

  constructor() {
    this.route.queryParamMap.pipe(take(1)).subscribe((parametros) => {
      const origem = parametros.get('copiarDe');
      this.envio.abrir(origem ? `novo|${origem}` : 'novo');
    });
    // A recusa vale para o que foi enviado: editar o formulário a tira da tela.
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.erro.set(null));
  }

  adicionarDia(): void {
    if (this.aguardandoReenvio()) return;
    this.incluirGrupo(criarGrupoDeDiaNaoUtil());
  }

  copiarDe(calendario: CalendarioDiasUteisDto): void {
    if (this.copiado || !this.formularioIntocado()) return;
    const { inicioDaCobertura, fimDaCobertura } = this.form.controls;
    this.copiado = true;
    inicioDaCobertura.setValue(calendario.inicioDaCobertura ?? '');
    fimDaCobertura.setValue(calendario.fimDaCobertura ?? '');
    calendario.diasNaoUteis.forEach((dia) => this.incluirGrupo(grupoDeDiaCopiado(dia)));
  }

  private formularioIntocado(): boolean {
    const { versaoDoCalendario, inicioDaCobertura, fimDaCobertura, diasNaoUteis } =
      this.form.controls;
    return !(
      this.form.dirty ||
      versaoDoCalendario.value ||
      inicioDaCobertura.value ||
      fimDaCobertura.value ||
      diasNaoUteis.length
    );
  }

  private incluirGrupo(dia: GrupoDoDia): void {
    this.observarChaveDoDia(dia);
    this.form.controls.diasNaoUteis.push(dia);
  }

  private observarChaveDoDia(dia: GrupoDoDia): void {
    const { abrangencia, codigoMunicipio, uf } = dia.controls;
    const mudancas = [abrangencia, codigoMunicipio, uf].map((controle) =>
      controle.valueChanges.pipe(startWith(controle.value), distinctUntilChanged(), skip(1)),
    );
    merge(...mudancas)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => descartarRecusasDoServidorPorCodigo(dia.controls.data, DUPLICIDADE));
  }

  removerDia(grupo: GrupoDoDia): void {
    const indice = this.form.controls.diasNaoUteis.controls.indexOf(grupo);
    if (indice < 0 || this.salvando() || this.aguardandoReenvio()) {
      return;
    }
    this.form.controls.diasNaoUteis.removeAt(indice);
  }

  salvar(): void {
    this.prepararValidacao();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.form.controls.diasNaoUteis.length === 0) {
      this.erro.set(SEM_DIA_NAO_UTIL);
      return;
    }
    const comando = comandoDeCriacaoDoCalendario(this.form);
    if (comando === null) return;
    this.gravar(this.api.criar(comando, this.envio.contexto(this.form.getRawValue())));
  }

  private prepararValidacao(): void {
    this.erro.set(null);
    this.recusa.set('');
    descartarRecusasDoServidor(this.form);
    this.form.controls.diasNaoUteis.controls.forEach((dia) => dia.updateValueAndValidity());
  }

  private gravar(operacao: Observable<ApiResult<string>>): void {
    if (this.escrita()) {
      return;
    }
    this.escrita.set(true);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      this.concluir(result);
      this.escrita.set(false);
    });
  }

  private concluir(result: ApiResult<string | void>): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (result.ok) {
      this.notifications.success('Calendário criado');
      void this.router.navigateByUrl(ROTA_DA_LISTA);
      return;
    }
    this.aplicarFalha(result.problem);
    this.recusa.set(this.erro() ? '' : 'Revise os campos indicados.');
  }

  private aplicarFalha(problem: ProblemDetails): void {
    aplicarPoliticaDaFalha(problem, this.notifications);
    const geral = marcarCausasDoCalendario(problemaComDataDaDuplicidade(problem), (campo) =>
      this.controleNoServidor(campo),
    );
    const texto = geral ?? (semCausas(problem) ? this.problemI18n.resolve(problem).title : null);
    this.erro.set(comAvisoDoEnvioPendente(texto, this.envio));
  }

  /** O controle que o campo do servidor aponta; `null` para campo fora da tela ou dia que não existe. */
  private controleNoServidor(campo: string): AbstractControl | null {
    const indice = indiceDoDiaNoServidor(campo);
    if (indice === null) {
      return controleDoCabecalho(this.form, campo);
    }
    const grupo = this.form.controls.diasNaoUteis.controls.at(indice);
    return grupo === undefined ? null : controleDoDiaNoServidor(grupo, campo);
  }
}

function problemaComDataDaDuplicidade(problem: ProblemDetails): ProblemDetails {
  const errors = problem.errors?.map((causa) => {
    const linha = causa.field && /^diasNaoUteis\[\d+\]$/i.test(causa.field);
    return causa.code === DATA_DUPLICADA_NO_CALENDARIO_CODE && linha
      ? { ...causa, field: `${causa.field}.data` }
      : causa;
  });
  return { ...problem, errors };
}
