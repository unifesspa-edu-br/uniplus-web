import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { explicarRecusa } from './recusas-do-enem';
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

it('não tem violações com decisão vigente, recusa e erro de validação', async () => {
  const recusa = explicarRecusa(
    {
      type: '',
      title: '',
      status: 422,
      code: 'uniplus.selecao.notas_do_enem.escolha_repetida',
      traceId: '',
    },
    'decisao',
  );
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: {
      providers: [
        {
          provide: DecisaoDoConflito,
          useValue: {
            registrar: vi.fn().mockResolvedValue({ estado: 'recusada', recusa }),
          },
        },
      ],
    },
  });
  const fixture = TestBed.createComponent(DecisaoDoCursoComponent);
  fixture.componentRef.setInput(
    'curso',
    umCurso({
      decisaoVigente: {
        id: '1',
        numeroDaLinha: 12,
        decididoPorNome: 'Pessoa Exemplo',
        decididoEm: '2027-01-01',
      },
    }),
  );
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
  (raiz.querySelector('button') as HTMLButtonElement).click();
  fixture.detectChanges();
  const controle = fixture.componentInstance as unknown as { justificativa: FormControl<string> };
  controle.justificativa.setValue('motivo');
  (raiz.querySelector('button') as HTMLButtonElement).click();
  await fixture.whenStable();
  fixture.detectChanges();
  expect(raiz.querySelector('sel-alerta-de-recusa')).not.toBeNull();
  expect(raiz.querySelector('[aria-invalid=true]')).not.toBeNull();
  expect(raiz.textContent).toContain('Decisão vigente: linha 12');
  expect((await axe.run(raiz, { rules: { region: { enabled: false } } })).violations).toEqual([]);
  raiz.remove();
});
