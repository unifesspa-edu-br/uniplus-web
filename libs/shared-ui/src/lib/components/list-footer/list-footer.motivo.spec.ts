import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { ListFooterComponent } from './list-footer';

describe('ListFooterComponent (motivo da indisponibilidade)', () => {
  it('repassa descritoPor ao pager, que passa a apontar para a frase da tela', () => {
    TestBed.configureTestingModule({ imports: [ListFooterComponent] });
    const fixture = TestBed.createComponent(ListFooterComponent);
    const frase = document.createElement('p');
    frase.id = 'frase-da-tela';
    document.body.appendChild(frase);
    fixture.componentRef.setInput('hasRows', true);
    fixture.componentRef.setInput('isDisabled', true);
    fixture.componentRef.setInput('descritoPor', frase.id);
    fixture.detectChanges();

    const anterior = fixture.nativeElement.querySelector('[data-pager="prev"]') as HTMLElement;
    expect(anterior.getAttribute('aria-describedby')).toBe(frase.id);
    frase.remove();
  });
});
