import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EscolhaDoCursoComponent } from './escolha-do-curso.component';

describe('ids de descrição da escolha de curso', () => {
  it.each([
    { alternativas: [], erro: null, esperado: null },
    { alternativas: [{ id: 'curso', nome: 'Curso' }], erro: null, esperado: 'lista-ajuda' },
    { alternativas: [], erro: 'Erro', esperado: 'lista-erro' },
    {
      alternativas: [{ id: 'curso', nome: 'Curso' }],
      erro: 'Erro',
      esperado: 'lista-ajuda lista-erro',
    },
  ])('associa a ajuda e o erro da lista: $esperado', ({ alternativas, erro, esperado }) => {
    const fixture = TestBed.createComponent(EscolhaDoCursoComponent);
    fixture.componentRef.setInput('ofertas', []);
    fixture.componentRef.setInput('ofertasDaSegunda', []);
    fixture.componentRef.setInput('indicaLista', true);
    fixture.componentRef.setInput('alternativasLista', alternativas);
    fixture.componentRef.setInput('erroLista', erro);
    fixture.detectChanges();
    const grupo = (fixture.nativeElement as HTMLElement).querySelector('[role="radiogroup"]');
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBe(esperado);
  });

  it.each([
    { aviso: null, esperado: 'inscricao-segunda-oferta-ajuda' },
    { aviso: 'Aviso', esperado: 'inscricao-segunda-oferta-ajuda inscricao-segunda-oferta-aviso' },
  ])('associa a ajuda e o aviso da segunda opção: $aviso', ({ aviso, esperado }) => {
    const fixture = TestBed.createComponent(EscolhaDoCursoComponent);
    fixture.componentRef.setInput('ofertas', []);
    fixture.componentRef.setInput('ofertasDaSegunda', []);
    fixture.componentRef.setInput('comSegundaOpcao', true);
    fixture.componentRef.setInput('avisoDaSegundaLimpa', aviso);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector(
      '#inscricao-segunda-oferta input',
    );
    expect(campo).not.toBeNull();
    const [contagem, ...ids] = (campo?.getAttribute('aria-describedby') || '').split(' ');
    expect(contagem.startsWith('ui-combobox-contagem')).toBe(true);
    expect(ids.join(' ') || null).toBe(esperado);
  });
});
