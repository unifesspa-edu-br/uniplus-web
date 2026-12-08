import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LinkDetalhesDoErroComponent } from './link-detalhes-do-erro.component';

describe('LinkDetalhesDoErroComponent', () => {
  it('mostra o endereço e informa a abertura em outra aba', () => {
    const fixture = TestBed.createComponent(LinkDetalhesDoErroComponent);
    fixture.componentRef.setInput('pagina', 'https://exemplo.org/erro');
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://exemplo.org/erro');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.textContent).toBe('Detalhes do erro, abre em nova aba');
    expect(link.querySelector('.sr-only')?.textContent).toBe(', abre em nova aba');
  });
});
