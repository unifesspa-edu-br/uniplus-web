import { InjectionToken } from '@angular/core';

export const RELOGIO_DO_EDITOR = new InjectionToken<() => number>('Relógio do editor', {
  factory: () => Date.now,
});
