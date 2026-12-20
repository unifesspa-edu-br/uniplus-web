import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SelectComponent } from './select';

describe('ids de descrição da seleção', () => {
  it.each([
    { nome: 'nenhuma mensagem', dica: '', erro: '', esperado: null },
    { nome: 'somente dica', dica: 'Dica', erro: '', esperado: 'campo-hint' },
    { nome: 'somente erro', dica: '', erro: 'Erro', esperado: 'campo-error' },
    { nome: 'dica e erro', dica: 'Dica', erro: 'Erro', esperado: 'campo-hint campo-error' },
  ])('associa os ids com $nome', ({ dica, erro, esperado }) => {
    const fixture = TestBed.createComponent(SelectComponent);
    fixture.componentRef.setInput('fieldLabel', 'Campo');
    fixture.componentRef.setInput('idDoCampo', 'campo');
    fixture.componentRef.setInput('hint', dica);
    fixture.componentRef.setInput('errorMessage', erro);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('select');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });

  it('não associa uma descrição quando o id externo está vazio', () => {
    const fixture = TestBed.createComponent(SelectComponent);
    fixture.componentRef.setInput('fieldLabel', 'Campo');
    fixture.componentRef.setInput('idDoCampo', 'campo');
    fixture.componentRef.setInput('descritoPor', '');
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('select');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  });
});
