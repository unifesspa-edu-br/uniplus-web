import { describe, expect, it } from 'vitest';
import { campoDaRecusa } from './campo-da-recusa-do-preenchimento';

describe('campoDaRecusa', () => {
  it.each([
    ['regraDeOcupacao', 'ocupacao'],
    ['regraDeOcupacao.codigo', 'ocupacao'],
    ['ordemDeOcupacao', 'ordem'],
    ['ordemDeOcupacao[0]', { linha: 'ordem', indice: 0 }],
    ['regraDoQuadroDeRemanejamento.versao', 'regra-do-quadro'],
    ['regraDoQuadroDeRemanejamento', 'regra-do-quadro'],
    ['quadroDeRemanejamento', 'quadro'],
    ['quadroDeRemanejamento[12]', { linha: 'quadro', indice: 12 }],
    ['quadroDeRemanejamento[1].modalidadeCodigo', { linha: 'quadro', indice: 1 }],
    ['quadroDeRemanejamento[1].destinos', { linha: 'quadro', indice: 1 }],
    ['quadroDeRemanejamento[1].destinos[2]', { linha: 'quadro', indice: 1 }],
    ['regraDoMomentoDoRemanejamento', 'momento'],
    ['regraDoMomentoDoRemanejamento.codigo', 'momento'],
    ['preenchimentoDasVagas', 'geral'],
    ['quadroDeRemanejamento[-1]', 'geral'],
    ['outro', 'geral'],
  ])('encaminha %s para o campo correspondente', (field, esperado) => {
    expect(campoDaRecusa(field)).toEqual(esperado);
  });
});
