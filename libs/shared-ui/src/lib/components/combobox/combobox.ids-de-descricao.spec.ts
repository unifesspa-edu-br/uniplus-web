import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ComboboxComponent } from './combobox';

describe('descrição do combobox', () => {
  it('mantém a contagem antes da descrição externa e ignora o id vazio', () => {
    const fixture = TestBed.createComponent(ComboboxComponent);
    fixture.componentRef.setInput('rotulo', 'Escolha');
    fixture.componentRef.setInput('grupos', []);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input');
    const contagem = (fixture.nativeElement as HTMLElement).querySelector('[role="status"]');
    expect(campo).not.toBeNull();
    expect(contagem).not.toBeNull();
    const id = contagem?.id;
    expect(campo?.getAttribute('aria-describedby')).toBe(id);
    fixture.componentRef.setInput('descritoPor', 'erro');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${id} erro`);
    fixture.componentRef.setInput('descritoPor', '');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(id);
    fixture.componentRef.setInput('descritoPor', null);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(id);
  });
});
