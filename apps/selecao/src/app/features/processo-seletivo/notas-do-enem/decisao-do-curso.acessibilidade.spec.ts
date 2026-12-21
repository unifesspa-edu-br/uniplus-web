import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito, umCurso } from './conflito-do-retorno.testing';

describe('decisão do curso: acessibilidade', () => {
  it.each([false, true])('não tem violações com erro visível: %s', async (comErro) => {
    TestBed.overrideComponent(DecisaoDoCursoComponent, {
      set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar: vi.fn() } }] },
    });
    const fixture = TestBed.createComponent(DecisaoDoCursoComponent);
    fixture.componentRef.setInput('curso', umCurso());
    fixture.componentRef.setInput('conflito', umConflito());
    fixture.componentRef.setInput('escopo', {
      processoId: 'processo',
      etapaId: 'etapa',
      edicao: '2025',
    });
    fixture.componentRef.setInput('prefixoDoId', 'teste');
    fixture.componentRef.setInput('podeResolver', true);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    document.body.append(raiz);
    if (comErro) {
      (raiz.querySelector('button') as HTMLButtonElement).click();
      fixture.detectChanges();
    }
    const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
    raiz.remove();
    expect(resultado.violations).toEqual([]);
  });
});
