import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito, umCurso } from './conflito-do-retorno.testing';

const texto = 'Primeira linha da justificativa.\nSegunda linha completa.';
const decisao = { id: '1', numeroDaLinha: 12, decididoPorNome: 'Pessoa', decididoEm: '2027-01-01' };

function montar(curso: ReturnType<typeof umCurso>) {
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar: vi.fn() } }] },
  });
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

it('associa o rótulo ao texto completo e preserva as quebras de linha', () => {
  const fixture = montar(umCurso({ decisaoVigente: { ...decisao, justificativa: texto } }));
  const lista = (fixture.nativeElement as HTMLElement).querySelector('ui-valor-em-consulta dl');
  expect(lista?.querySelector('dt')?.textContent?.trim()).toBe('Justificativa');
  expect(lista?.querySelector('dd')?.textContent?.trim()).toBe(texto);
  expect(lista?.querySelector('dd')?.classList.contains('dado__valor')).toBe(true);
});

it.each([decisao, { ...decisao, justificativa: null }])(
  'não mostra rótulo sem justificativa',
  (vigente) => {
    const fixture = montar(umCurso({ decisaoVigente: vigente }));
    expect(fixture.nativeElement.querySelector('ui-valor-em-consulta')).toBeNull();
  },
);

it('atualiza a justificativa quando chega outra decisão', () => {
  const curso = umCurso({ decisaoVigente: { ...decisao, justificativa: texto } });
  const fixture = montar(curso);
  fixture.componentRef.setInput('curso', {
    ...curso,
    decisaoVigente: { ...decisao, justificativa: 'Outro motivo.' },
  });
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('dd')?.textContent).toContain('Outro motivo.');
  expect(fixture.nativeElement.textContent).not.toContain(texto);
});

it('mostra a decisão sem formulário quando nenhuma linha concorre', () => {
  const curso = umCurso({
    valoresDasLinhas: [],
    decisaoVigente: { ...decisao, justificativa: texto },
  });
  const fixture = montar(curso);
  expect(fixture.nativeElement.textContent).toContain('Decisão vigente: linha 12');
  expect(fixture.nativeElement.querySelector('dd')?.textContent).toContain(texto);
  expect(fixture.nativeElement.querySelector('textarea')).toBeNull();
  expect(fixture.nativeElement.querySelector('button')).toBeNull();
});

it('não expõe a justificativa no console, título ou endereço', () => {
  const metodos = (['log', 'warn', 'error', 'info', 'debug'] as const).map((metodo) =>
    vi.spyOn(console, metodo),
  );
  try {
    const fixture = montar(umCurso({ decisaoVigente: { ...decisao, justificativa: texto } }));
    expect(fixture.nativeElement.textContent).toContain(texto);
    for (const metodo of metodos) {
      expect(JSON.stringify(metodo.mock.calls)).not.toContain(JSON.stringify(texto).slice(1, -1));
    }
    expect(document.title).not.toContain(texto);
    expect(decodeURIComponent(window.location.href)).not.toContain(texto);
  } finally {
    for (const metodo of metodos) metodo.mockRestore();
  }
});
