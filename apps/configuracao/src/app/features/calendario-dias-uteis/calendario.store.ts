import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { coberturaDe } from './cobertura-do-calendario';
import { LeituraDoCalendario } from './leitura-do-calendario';

/** A leitura do calendário aberto, do dataset inteiro: o recorte da grade é feito sobre ela. */
@Injectable()
export class CalendarioStore {
  private readonly route = inject(ActivatedRoute);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  /** O Router reaproveita a página ao navegar entre duas rotas `:id`, então o id acompanha a rota. */
  readonly calendarioId = toSignal(this.route.params.pipe(map((params) => params['id'] ?? '')), {
    initialValue: this.route.snapshot.paramMap.get('id') ?? '',
  });

  private readonly leitura = new LeituraDoCalendario(() => this.calendarioId());
  private readonly recurso = this.leitura.recurso;

  readonly calendario = this.recurso.data;
  readonly cobertura = computed(() => {
    const calendario = this.calendario();
    return calendario ? coberturaDe(calendario) : null;
  });
  readonly carregando = this.recurso.isLoading;

  /**
   * `carregando` também cobre a recarga que sucede uma inclusão, e trocar a grade pelo spinner
   * desmontaria a subárvore: o mês em que a pessoa estava, a rolagem e o foco do dia se perderiam.
   * Na recarga a grade anterior fica à vista até o dataset novo chegar.
   */
  readonly carregandoPrimeiraVez = computed(() => this.carregando() && this.calendario() === null);

  /** O calendário não existe (404): repetir a leitura não muda nada, então não há falha a repetir. */
  readonly naoEncontrado = this.leitura.naoEncontrado;
  readonly mensagemDeErro = this.leitura.mensagemDeErro;

  /**
   * Registros do dataset, não datas. Duas ocorrências no mesmo dia, de abrangências diferentes, são
   * duas entradas próprias, e é por entrada que o dataset é conferido antes de virar vigente.
   */
  readonly totalDiasNaoUteis = computed(() => this.calendario()?.diasNaoUteis.length ?? 0);

  constructor() {
    effect(() => {
      const problem = this.recurso.problem();
      if (problem && problem.status >= 500) {
        const titulo = this.problemI18n.resolve(problem).title;
        untracked(() => this.notifications.errorFromProblem(problem, { title: titulo }));
      }
    });
  }

  tentarNovamente(): void {
    this.leitura.tentarNovamente();
  }

  recarregar(): void {
    this.recurso.reload();
  }
}
