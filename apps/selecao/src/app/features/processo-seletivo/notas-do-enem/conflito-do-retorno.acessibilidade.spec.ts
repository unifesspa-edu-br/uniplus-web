import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { expect, it, vi } from 'vitest';
import { ConflitoDoRetornoComponent } from './conflito-do-retorno.component';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito, umCurso, umaLinha } from './conflito-do-retorno.testing';

it('não apresenta violações com duas linhas e dois cursos', async () => {
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar: vi.fn() } }] },
  });
  const fixture = TestBed.createComponent(ConflitoDoRetornoComponent);
  fixture.componentRef.setInput(
    'conflito',
    umConflito({
      linhas: [umaLinha(), umaLinha({ numeroDaLinha: 13 })],
      cursos: [umCurso(), umCurso({ oferta: { id: '2', nome: 'Outro curso', ordem: 2 } })],
    }),
  );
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
  const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
  raiz.remove();
  expect(resultado.violations).toEqual([]);
});
