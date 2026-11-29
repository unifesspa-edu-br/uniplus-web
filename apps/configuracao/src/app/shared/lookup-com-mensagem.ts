import { DestroyRef, inject, signal, type WritableSignal } from '@angular/core';
import {
  lookupCompleto,
  ProblemI18nService,
  type ApiResult,
  type Cursor,
} from '@uniplus/shared-core/http';
import { tap, type Observable } from 'rxjs';

export function lookupComMensagem<T>(
  pagina: (cursor?: Cursor) => Observable<ApiResult<readonly T[]>>,
  destroyRef: DestroyRef,
) {
  const i18n = inject(ProblemI18nService);
  const mensagem = signal<string | null>(null);
  const lookup = lookupCompleto<T>(
    (cursor) => acompanharPagina(pagina(cursor), mensagem, i18n),
    destroyRef,
  );
  return { ...lookup, mensagem: mensagem.asReadonly() };
}

function acompanharPagina<T>(
  pagina: Observable<ApiResult<readonly T[]>>,
  mensagem: WritableSignal<string | null>,
  i18n: ProblemI18nService,
): Observable<ApiResult<readonly T[]>> {
  return pagina.pipe(
    tap({
      next: (resultado) => mensagem.set(resultado.ok ? null : i18n.mensagemDaFalha(resultado)),
      error: (erro: unknown) => mensagem.set(i18n.mensagemDaFalha(erro)),
    }),
  );
}
