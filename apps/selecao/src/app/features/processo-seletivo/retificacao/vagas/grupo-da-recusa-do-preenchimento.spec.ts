import { describe, expect, it } from 'vitest';
import { grupoDaRecusaDoPreenchimento } from './recusas-do-preenchimento-na-retificacao';

describe('grupo da recusa do preenchimento', () => {
  it.each([
    ['/preenchimentoDasVagas/regraDeOcupacao/codigo', 'ocupacao'],
    ['/preenchimentoDasVagas/ordemDeOcupacao/0', 'ocupacao'],
    ['/preenchimentoDasVagas/regraDoQuadroDeRemanejamento', 'quadro'],
    ['/preenchimentoDasVagas/quadroDeRemanejamento/0/destinos/0', 'quadro'],
    ['/preenchimentoDasVagas/regraDoMomentoDoRemanejamento', 'momento'],
    ['/preenchimentoDasVagas', 'geral'],
    ['/outraSecao', null],
    ['/preenchimentoDasVagasExtra', null],
  ])('classifica %s como %s', (campo, grupo) => {
    expect(grupoDaRecusaDoPreenchimento(campo)).toBe(grupo);
  });
});
