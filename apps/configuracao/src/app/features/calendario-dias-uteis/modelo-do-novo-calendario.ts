import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { CalendarioDiasUteisDto, CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';

@Injectable()
export class ModeloDoNovoCalendario {
  private readonly route = inject(ActivatedRoute);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly origem = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('copiarDe'))),
    {
      initialValue: null,
    },
  );
  private readonly recurso = useApiResource<CalendarioDiasUteisDto>(() => {
    const id = this.origem();
    return id
      ? {
          url: `${this.basePath}/api/configuracao/calendarios-dias-uteis/${id}`,
          context: withVendorMime('calendario-dias-uteis', 1),
        }
      : undefined;
  });

  readonly copiando = computed(() => !!this.origem());
  readonly carregando = this.recurso.isLoading;
  readonly calendario = this.recurso.data;
  readonly naoEncontrado = computed(
    () => this.recurso.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );
  readonly mensagemDeErro = computed<string | null>(() => {
    if (this.naoEncontrado()) return null;
    const problem = this.recurso.problem();
    if (problem) return this.problemI18n.resolve(problem).title;
    return this.recurso.error() ? this.problemI18n.semResposta().title : null;
  });

  tentarNovamente(): void {
    if (!this.carregando()) this.recurso.reload();
  }
}
