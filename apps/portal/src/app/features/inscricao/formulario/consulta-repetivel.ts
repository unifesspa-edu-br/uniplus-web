import { computed, signal } from '@angular/core';
import {
  Observable,
  Subject,
  concatMap,
  defer,
  finalize,
  startWith,
  switchMap,
  take,
  toArray,
} from 'rxjs';

/** Uma consulta sem prazo, de que a tela depende para se liberar e que a pessoa pode pedir de novo. */
export class ConsultaRepetivel {
  private readonly pedidosDeNovo = new Subject<void>();
  private readonly emCurso = signal(0);
  /** A tela espera a resposta, e a pessoa pode pedir a consulta de novo. */
  readonly conferindo = computed(() => this.emCurso() > 0);

  /** Descarta a consulta em curso, cuja resposta não vale mais, e consulta outra vez. */
  conferirDeNovo(): void {
    this.pedidosDeNovo.next();
  }

  /** Emite só a resposta da consulta mais recente e termina com ela, ou sem emitir se não há o que consultar. */
  acompanhar<T>(consultar: () => Observable<T>): Observable<T> {
    return defer(() => {
      this.emCurso.update((consultas) => consultas + 1);
      return this.pedidosDeNovo.pipe(
        startWith(undefined),
        switchMap(() => consultar().pipe(take(1), toArray())),
        take(1),
        concatMap((respostas) => respostas),
        finalize(() => this.emCurso.update((consultas) => consultas - 1)),
      );
    });
  }
}
