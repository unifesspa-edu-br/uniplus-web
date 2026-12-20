import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { FalhaDeLeituraDoCampoComponent } from './falha-de-leitura-do-campo';

describe('FalhaDeLeituraDoCampoComponent', () => {
  it.each([
    ['indisponível com motivo: o botão aponta o motivo', 'motivo'],
    ['indisponível sem motivo: o botão não aponta descrição', null],
  ])('%s', (_titulo, motivo) => {
    const fixture = TestBed.createComponent(FalhaDeLeituraDoCampoComponent);
    fixture.componentRef.setInput('leitura', {
      visivel: signal(true),
      mensagem: signal('Falha'),
      fase: signal('inicial'),
      pendente: signal(false),
      indisponivel: signal(true),
      idDoMotivo: signal(motivo),
      tentar: vi.fn(),
    });
    fixture.detectChanges();
    const botao = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(botao?.getAttribute('aria-describedby')).toBe(motivo);
  });
});
