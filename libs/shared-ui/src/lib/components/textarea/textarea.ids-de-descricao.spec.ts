import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TextareaComponent } from './textarea';

describe('ids de descrição da área de texto', () => {
  it.each([
    { nome: 'nenhuma mensagem', dica: '', erro: '', sufixos: [] },
    { nome: 'somente dica', dica: 'Dica', erro: '', sufixos: ['hint'] },
    { nome: 'somente erro', dica: '', erro: 'Erro', sufixos: ['error'] },
    { nome: 'dica e erro', dica: 'Dica', erro: 'Erro', sufixos: ['hint', 'error'] },
  ])('associa os ids com $nome', ({ dica, erro, sufixos }) => {
    const fixture = TestBed.createComponent(TextareaComponent);
    fixture.componentRef.setInput('fieldLabel', 'Campo');
    fixture.componentRef.setInput('hint', dica);
    fixture.componentRef.setInput('errorMessage', erro);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('textarea');
    expect(campo).not.toBeNull();
    const esperado = sufixos.map((sufixo) => `${campo?.id}-${sufixo}`).join(' ') || null;
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });

  it('o aviso externo vem antes da dica e do erro', () => {
    const fixture = TestBed.createComponent(TextareaComponent);
    fixture.componentRef.setInput('fieldLabel', 'Campo');
    fixture.componentRef.setInput('hint', 'Dica');
    fixture.componentRef.setInput('descritoPor', 'aviso-da-pagina');
    fixture.detectChanges();

    const campo = (fixture.nativeElement as HTMLElement).querySelector('textarea');
    expect(campo?.getAttribute('aria-describedby')).toBe(`aviso-da-pagina ${campo?.id}-hint`);
  });
});
