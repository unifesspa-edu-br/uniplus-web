import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EscritosPorCopiarComponent, type EscritoPorCopiar } from './escritos-por-copiar.component';

function montar(escritos: readonly EscritoPorCopiar[]): HTMLElement {
  const tela = TestBed.createComponent(EscritosPorCopiarComponent);
  tela.componentRef.setInput('escritos', escritos);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('EscritosPorCopiarComponent', () => {
  it('sem nada escrito, mantém o anúncio vazio e não mostra a lista', () => {
    const tela = montar([]);

    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    expect(tela.querySelector('section')).toBeNull();
  });

  it('anuncia e lista cada escrito com o título dele', () => {
    const tela = montar([{ titulo: 'Parecer', linhas: ['Falta o verso.'] }]);

    expect(tela.querySelector('[role="status"]')?.textContent).toContain('não foi gravada');
    expect(tela.querySelector('section')?.textContent).toContain('Parecer');
    expect(tela.querySelector('section')?.textContent).toContain('Falta o verso.');
  });
});
