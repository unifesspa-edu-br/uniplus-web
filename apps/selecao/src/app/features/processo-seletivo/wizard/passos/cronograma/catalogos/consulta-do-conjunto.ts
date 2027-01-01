import { of, tap, type Observable } from 'rxjs';
import { isApiOk, type ApiOk, type ApiResult } from '@uniplus/shared-core/http';

/**
 * Uma lista de um conjunto em que vêm todas ou nenhuma. Guarda a resposta boa até o conjunto se
 * completar, para a nova tentativa pedir só o que falhou.
 */
export class ConsultaDoConjunto<T> {
  private acerto: ApiOk<T> | null = null;

  constructor(private readonly consultar: () => Observable<ApiResult<T>>) {}

  ler(): Observable<ApiResult<T>> {
    if (this.acerto !== null) return of(this.acerto);
    return this.consultar().pipe(
      tap((resposta) => {
        if (isApiOk(resposta)) this.acerto = resposta;
      }),
    );
  }

  /** Com o conjunto completo, a leitura seguinte pede de novo. */
  esquecer(): void {
    this.acerto = null;
  }
}
