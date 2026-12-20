import { describe, expect, it } from 'vitest';
import { campoDoPonteiroDoPreenchimento } from './recusas-do-preenchimento-na-retificacao';

describe('campo da recusa do preenchimento', () => {
  it.each([
    ['regraDeOcupacao', 'ocupacao'],
    ['regraDoQuadroDeRemanejamento', 'regra-do-quadro'],
    ['regraDoMomentoDoRemanejamento', 'momento'],
    ['ordemDeOcupacao', 'ordem'],
    ['quadroDeRemanejamento', 'quadro'],
    ['ordemDeOcupacao/1', { linha: 'ordem', indice: 1 }],
    ['quadroDeRemanejamento/1/destinos', { linha: 'quadro', indice: 1 }],
    ['', 'geral'],
    ['desconhecido', 'geral'],
  ])('identifica o campo %s', (campo, esperado) => {
    expect(campoDoPonteiroDoPreenchimento(`/preenchimentoDasVagas/${campo}`)).toEqual(esperado);
  });

  it('identifica o ponteiro do bloco sem campo', () => {
    expect(campoDoPonteiroDoPreenchimento('/preenchimentoDasVagas')).toBe('geral');
  });

  it('ignora ponteiros de outras seções', () => {
    expect(campoDoPonteiroDoPreenchimento('/outraSecao/regraDeOcupacao')).toBeNull();
  });
});
