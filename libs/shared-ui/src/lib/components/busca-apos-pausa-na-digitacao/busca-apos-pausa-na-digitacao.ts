import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ESPERA_DA_DIGITACAO_MS } from '../valor-de-municipio/valor-de-municipio';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';

export function buscaAposPausaNaDigitacao(termo: Signal<string>): Signal<string> {
  return toSignal(
    toObservable(termo).pipe(
      map((valor) => valor.trim()),
      debounceTime(ESPERA_DA_DIGITACAO_MS),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );
}
