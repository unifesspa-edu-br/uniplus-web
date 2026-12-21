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

import axe from 'axe-core';
describe('QuadroDasLinhasComponent: acessibilidade', () => {
  for (const quantidade of [2, 3]) {
    it(`não tem violações com ${quantidade} linhas`, async () => {
      const raiz = montar(quantidade);
      document.body.append(raiz);
      const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
      raiz.remove();
      expect(resultado.violations).toEqual([]);
    });
  }
  it('apresenta a diferença em texto na célula', () => {
    expect(montar().querySelector('td.quadro__diferenca')?.textContent).toContain('difere');
  });
});

it('explica valores iguais e diferentes em três linhas acessíveis', async () => {
  const fixture = TestBed.createComponent(QuadroDasLinhasComponent);
  fixture.componentRef.setInput('linhas', [
    umaLinha({ numeroDaLinha: 1, mesmoNumeroDoEnemQue: [2], notas: [{ ...nota, nota: 500 }] }),
    umaLinha({ numeroDaLinha: 2, mesmoNumeroDoEnemQue: [1], notas: [{ ...nota, nota: 500 }] }),
    umaLinha({
      numeroDaLinha: 3,
      mesmoNumeroDoEnemQue: [],
      numeroDeInscricaoNoEnemMascarado: '********5678',
      notas: [{ ...nota, nota: 600 }],
    }),
  ]);
  fixture.componentRef.setInput('cursos', [
    umCurso({
      valoresDasLinhas: [
        { numeroDaLinha: 1, valorNaPrecisao: 500, eliminada: false },
        { numeroDaLinha: 2, valorNaPrecisao: 500, eliminada: false },
        { numeroDaLinha: 3, valorNaPrecisao: 600, eliminada: false },
      ],
    }),
  ]);
  fixture.componentRef.setInput('prefixoDoId', 'teste');
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  document.body.append(raiz);
  for (const linha of raiz.querySelectorAll('tbody tr')) {
    const celulas = linha.querySelectorAll('td');
    expect(celulas[1].textContent).toContain('igual à linha 1');
    expect(celulas[2].textContent).toContain('difere das demais');
  }
  const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
  expect(resultado.violations).toEqual([]);
  raiz.remove();
});
