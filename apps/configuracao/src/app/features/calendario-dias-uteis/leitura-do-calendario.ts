import { computed, inject } from '@angular/core';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { CalendarioDiasUteisDto, CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';

export class LeituraDoCalendario {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  readonly recurso = useApiResource<CalendarioDiasUteisDto>(() => {
    const identificador = this.identificador();
    return identificador === null
      ? undefined
      : {
          url: `${this.basePath}/api/configuracao/calendarios-dias-uteis/${encodeURIComponent(identificador)}`,
          context: withVendorMime('calendario-dias-uteis', 1),
        };
  });
  readonly naoEncontrado = computed(
    () => this.recurso.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );
  readonly mensagemDeErro = computed<string | null>(() => {
    if (this.naoEncontrado()) return null;
    const problem = this.recurso.problem();
    if (problem) return this.problemI18n.resolve(problem).title;
    return this.recurso.error() ? this.problemI18n.semResposta().title : null;
  });

  constructor(private readonly identificador: () => string | null) {}

  tentarNovamente(): void {
    if (!this.recurso.isLoading()) this.recurso.reload();
  }
}
