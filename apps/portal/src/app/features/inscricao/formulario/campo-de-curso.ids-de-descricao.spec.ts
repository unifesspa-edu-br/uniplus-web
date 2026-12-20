import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CampoDeCursoComponent } from './campo-de-curso.component';

describe('ids de descrição do campo de curso', () => {
  it.each([
    { descricao: null, erro: null, esperado: null },
    { descricao: '', erro: null, esperado: null },
    { descricao: 'ajuda', erro: null, esperado: 'ajuda' },
    { descricao: null, erro: 'Erro', esperado: 'erro' },
    { descricao: 'ajuda', erro: 'Erro', esperado: 'ajuda erro' },
  ])('associa a descrição $descricao e o erro $erro', ({ descricao, erro, esperado }) => {
    const fixture = TestBed.createComponent(CampoDeCursoComponent);
    fixture.componentRef.setInput('ofertas', []);
    fixture.componentRef.setInput('rotulo', 'Curso');
    fixture.componentRef.setInput('erroId', 'erro');
    fixture.componentRef.setInput('descritoPor', descricao);
    fixture.componentRef.setInput('erro', erro);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(campo).not.toBeNull();
    const [contagem, ...ids] = (campo?.getAttribute('aria-describedby') || '').split(' ');
    expect(contagem.startsWith('ui-combobox-contagem')).toBe(true);
    expect(ids.join(' ') || null).toBe(esperado);
  });
});
