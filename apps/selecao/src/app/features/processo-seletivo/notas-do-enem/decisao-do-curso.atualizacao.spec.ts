import { TestBed } from '@angular/core/testing';
import { beforeEach, expect, it, vi } from 'vitest';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito, umCurso } from './conflito-do-retorno.testing';

const registrar = vi.fn();
const vigente = { id: '1', numeroDaLinha: 12, decididoPorNome: 'Pessoa', decididoEm: '2027-01-01' };
beforeEach(() => {
  registrar.mockReset().mockResolvedValue({ estado: 'ignorada' });
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar } }] },
  });
});
function montar(curso: ReturnType<typeof umCurso>) {
  const fixture = TestBed.createComponent(DecisaoDoCursoComponent);
  fixture.componentRef.setInput('curso', curso);
  fixture.componentRef.setInput('conflito', umConflito());
  fixture.componentRef.setInput('escopo', {
    processoId: 'processo',
    etapaId: 'etapa',
    edicao: '2025',
  });
  fixture.componentRef.setInput('prefixoDoId', 'teste');
  fixture.componentRef.setInput('podeResolver', true);
  fixture.detectChanges();
  return fixture;
}
function preencher(raiz: HTMLElement, valor: string): void {
  const campo = raiz.querySelector('textarea') as HTMLTextAreaElement;
  campo.value = valor;
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}
function confirmar(raiz: HTMLElement): void {
  (raiz.querySelector('button') as HTMLButtonElement).click();
}

const cursoComDuasLinhas = () =>
  umCurso({
    valoresDasLinhas: [
      { numeroDaLinha: 12, valorNaPrecisao: 1, eliminada: false },
      { numeroDaLinha: 13, valorNaPrecisao: 2, eliminada: false },
    ],
  });

it('mantém escolha e justificativa quando o curso é atualizado sem mudanças', async () => {
  const curso = cursoComDuasLinhas();
  const fixture = montar(curso);
  const raiz = fixture.nativeElement as HTMLElement;
  (raiz.querySelectorAll('input[type=radio]')[1] as HTMLInputElement).click();
  preencher(raiz, 'justificativa');
  fixture.componentRef.setInput('curso', { ...curso });
  fixture.detectChanges();
  expect((raiz.querySelectorAll('input[type=radio]')[1] as HTMLInputElement).checked).toBe(true);
  expect(raiz.querySelector('textarea')?.value).toBe('justificativa');
  confirmar(raiz);
  await fixture.whenStable();
  expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ numeroDaLinha: 13 }));
});

it('restaura a pré-marcação quando a decisão vigente muda', () => {
  const curso = cursoComDuasLinhas();
  const fixture = montar(curso);
  const radios = fixture.nativeElement.querySelectorAll(
    'input[type=radio]',
  ) as NodeListOf<HTMLInputElement>;
  radios[1].click();
  fixture.componentRef.setInput('curso', { ...curso, decisaoVigente: vigente });
  fixture.detectChanges();
  expect(radios[0].checked).toBe(true);
});

it('restaura a pré-marcação quando a oferta muda', () => {
  const curso = cursoComDuasLinhas();
  const fixture = montar(curso);
  const radios = fixture.nativeElement.querySelectorAll(
    'input[type=radio]',
  ) as NodeListOf<HTMLInputElement>;
  radios[1].click();
  fixture.componentRef.setInput('curso', { ...curso, oferta: { ...curso.oferta, id: 'outra' } });
  fixture.detectChanges();
  expect(radios[0].checked).toBe(true);
});
