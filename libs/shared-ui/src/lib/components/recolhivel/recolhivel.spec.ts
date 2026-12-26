import { Component, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { RecolhivelComponent } from './recolhivel';

@Component({
  standalone: true,
  imports: [RecolhivelComponent],
  template: `<ui-recolhivel titulo="Definição"><p>Conteúdo</p></ui-recolhivel>`,
})
class HospedeiroDeTeste {}

@Component({
  standalone: true,
  imports: [RecolhivelComponent],
  template: `<ui-recolhivel titulo="Definição" [nivel]="4" [(aberto)]="aberto"
    ><p>Conteúdo</p></ui-recolhivel
  >`,
})
class HospedeiroQueAcompanha {
  readonly aberto = signal(false);
}

describe('RecolhivelComponent', () => {
  it('chega recolhido, abre e fecha pelo título e anuncia o estado', () => {
    const fixture = TestBed.createComponent(HospedeiroDeTeste);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const titulo = raiz.querySelector('button') as HTMLButtonElement;
    const corpo = raiz.querySelector(`#${titulo.getAttribute('aria-controls')}`) as HTMLElement;

    expect(titulo.textContent).toContain('Definição');
    expect(titulo.getAttribute('aria-expanded')).toBe('false');
    expect(corpo.hidden).toBe(true);

    titulo.click();
    fixture.detectChanges();
    expect(titulo.getAttribute('aria-expanded')).toBe('true');
    expect(corpo.hidden).toBe(false);
    expect(corpo.textContent).toContain('Conteúdo');

    titulo.click();
    fixture.detectChanges();
    expect(corpo.hidden).toBe(true);
  });

  it('quem hospeda abre o bloco e sabe quando o usuário o fecha', () => {
    const fixture = TestBed.createComponent(HospedeiroQueAcompanha);
    fixture.detectChanges();
    const titulo = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;

    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    expect(titulo.getAttribute('aria-expanded')).toBe('true');

    titulo.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(titulo.getAttribute('aria-expanded')).toBe('false');
  });

  it('anuncia o nível de título pedido e, sem ele, o do próprio elemento', () => {
    const nivelDe = (hospedeiro: Type<unknown>): string | null | undefined => {
      const fixture = TestBed.createComponent(hospedeiro);
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).querySelector('h3')?.getAttribute('aria-level');
    };

    expect(nivelDe(HospedeiroQueAcompanha)).toBe('4');
    expect(nivelDe(HospedeiroDeTeste)).toBeNull();
  });
});
