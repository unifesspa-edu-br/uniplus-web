import { describe, expect, it } from 'vitest';
import { umaEtapaDoCronograma } from '../../shared/etapa-do-cronograma.testing';
import { lugarDaRecusaNaEtapa } from './lugar-da-recusa-na-etapa';

describe('lugar da recusa na etapa', () => {
  const enviadas = [umaEtapaDoCronograma({ nome: 'Prova' })];
  it.each([
    ['etapas[0].notaMinima', 'Prova — Nota mínima'],
    ['etapas[0].itensDeAvaliacao[2].pontuacaoMaxima', 'Prova — Item 3 — Pontuação máxima'],
    ['etapas[0].escalaDeAtendimento[1].fracao', 'Prova — Nível 2 — Percentual da pontuação'],
    ['etapas[0].recursos[0].atoAncoraCodigo', 'Prova — Recurso 1 — Contra qual publicação'],
    ['etapas[0].recursos[1].prazoValor', 'Prova — Recurso 2 — Prazo de interposição (valor)'],
    ['etapas[0].nome', 'Prova'],
    ['etapas[0].bancas[0].tipoBancaId', 'Prova'],
    ['etapas[1].nome', undefined],
    ['fases[0].fim', undefined],
  ])('identifica %s', (campo, esperado) => {
    expect(lugarDaRecusaNaEtapa(campo, enviadas)).toBe(esperado);
  });
  it('numera a etapa sem nome', () => {
    expect(lugarDaRecusaNaEtapa('etapas[0].nome', [umaEtapaDoCronograma({ nome: '' })])).toBe(
      'Etapa 1',
    );
  });
});
