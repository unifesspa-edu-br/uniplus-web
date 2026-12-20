import { expect } from 'vitest';
import { type ComponentFixture } from '@angular/core/testing';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';

export function pararEdicao(
  store: ProcessoSeletivoStore,
  fixture: ComponentFixture<unknown>,
): void {
  store.salvando.set(true);
  fixture.detectChanges();
}

export function conferirIds(raiz: HTMLElement): void {
  const ids = Array.from(raiz.querySelectorAll<HTMLElement>('[id]'), (elemento) => elemento.id);
  expect.soft(new Set(ids).size).toBe(ids.length);
  for (const elemento of raiz.querySelectorAll('[aria-describedby]')) {
    for (const id of (elemento.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter(Boolean)) {
      expect.soft(document.getElementById(id) ?? raiz.querySelector(`[id="${id}"]`)).not.toBeNull();
    }
  }
}
