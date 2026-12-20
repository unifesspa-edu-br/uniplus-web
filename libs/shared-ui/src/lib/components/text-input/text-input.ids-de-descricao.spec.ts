import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TextInputComponent } from './text-input';

describe('ids de descrição do campo de texto', () => {
  it.each([
    { nome: 'nenhuma mensagem', dica: '', erro: '', sufixos: [] },
    { nome: 'somente dica', dica: 'Dica', erro: '', sufixos: ['hint'] },
    { nome: 'somente erro', dica: '', erro: 'Erro', sufixos: ['error'] },
    { nome: 'dica e erro', dica: 'Dica', erro: 'Erro', sufixos: ['hint', 'error'] },
  ])('associa os ids com $nome', ({ dica, erro, sufixos }) => {
    const fixture = TestBed.createComponent(TextInputComponent);
    fixture.componentRef.setInput('fieldLabel', 'Campo');
    fixture.componentRef.setInput('hint', dica);
    fixture.componentRef.setInput('errorMessage', erro);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(campo).not.toBeNull();
    const esperado = sufixos.map((sufixo) => `${campo?.id}-${sufixo}`).join(' ') || null;
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });
});
