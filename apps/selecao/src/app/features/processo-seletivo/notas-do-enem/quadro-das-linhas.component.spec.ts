import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { QuadroDasLinhasComponent } from './quadro-das-linhas.component';
import { umConflito, umCurso, umaLinha } from './conflito-do-retorno.testing';
import type { LinhaDoConflito } from './conflito-do-retorno';

const nota = {
  areaCodigo: 'CN',
  nota: 712.45,
  situacao: {
    codigo: 'PRESENTE' as LinhaDoConflito['notas'][number]['situacao']['codigo'],
    rotulo: 'Presente',
  },
};
function montar(quantidade = 2, iguais = false): HTMLElement {
  const linhas = [
    umaLinha({ notas: [nota] }),
    umaLinha({
      numeroDaLinha: 13,
      numeroDeInscricaoNoEnemMascarado: null,
      notas: [{ ...nota, nota: iguais ? 712.45 : 600 }],
    }),
    umaLinha({ numeroDaLinha: 14 }),
  ].slice(0, quantidade);
  const conflito = umConflito({
    linhas,
    cursos: [
      umCurso({
        valoresDasLinhas: [
          { numeroDaLinha: 12, valorNaPrecisao: 712.4, eliminada: false },
          { numeroDaLinha: 13, valorNaPrecisao: 600, eliminada: true },
        ],
      }),
    ],
  });
  const fixture = TestBed.createComponent(QuadroDasLinhasComponent);
  fixture.componentRef.setInput('linhas', conflito.linhas);
  fixture.componentRef.setInput('cursos', conflito.cursos);
  fixture.componentRef.setInput('prefixoDoId', 'teste');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('QuadroDasLinhasComponent', () => {
  it('mostra uma coluna para cada linha', () => {
    expect(montar().querySelectorAll('thead th')).toHaveLength(3);
  });
  it('mostra inscrição mascarada e ausência', () => {
    const texto = montar().textContent ?? '';
    expect(texto).toContain('********1234');
    expect(texto).toContain('não informado');
  });
  it('mostra nota e presença', () => {
    const texto = montar().textContent ?? '';
    expect(texto).toContain('712,45');
    expect(texto).toContain('Presente');
  });
  it('indica diferenças e omite o texto para notas iguais', () => {
    expect(montar().textContent).toContain('difere da outra linha');
    expect(montar(2, true).querySelector('td.quadro__diferenca')).toBeNull();
  });
  it('mostra média, indicação, eliminação e ausência no curso', () => {
    const texto = montar(3).textContent ?? '';
    for (const esperado of [
      'Curso de Teste',
      '712,4',
      'Indicada pelo sistema',
      'Eliminada neste curso',
      'não concorre',
    ])
      expect(texto).toContain(esperado);
  });
  it('mostra sem nota quando falta uma área em uma linha', () => {
    expect(montar(3).textContent).toContain('sem nota');
  });
  it('descreve diferenças entre três linhas', () => {
    expect(montar(3).textContent).toContain('difere das outras linhas');
  });
  it('mostra três colunas de linhas', () => {
    expect(montar(3).querySelectorAll('thead th')).toHaveLength(4);
  });
});
