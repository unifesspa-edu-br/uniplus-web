import type { IdentificadorDoItem } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { umaEtapaDoCronograma, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { umaFaseDoCronograma } from '../../shared/fase-do-cronograma.testing';
import { lugarDaCausaNaPublicacao } from './lugar-da-causa-na-publicacao';

const CRONOGRAMA = {
  fases: [
    umaFaseDoCronograma({ codigo: 'INSCRICAO', tipoFaseId: 'f1', ordem: 1 }),
    umaFaseDoCronograma({ codigo: 'CLASSIFICACAO', tipoFaseId: 'f2', ordem: 2 }),
  ],
  etapas: [
    umaEtapaDoCronograma({ id: 'etapa-0', nome: 'Prova objetiva' }),
    umaEtapaDoCronograma({
      id: 'etapa-1',
      nome: '',
      recursos: [umRecursoDaEtapa({ id: 'recurso-1' })],
    }),
  ],
};

const NOMES: Readonly<Record<string, string>> = { f1: 'Inscrição', f2: 'Classificação' };

const daFase = (identificador: string) => ({ lista: 'fases', identificador });
const daEtapa = (identificador: string) => ({ lista: 'etapas', identificador });
const doRecurso = (identificador: string) => ({ lista: 'recursos', identificador });

function lugar(campo: string, identificadores: IdentificadorDoItem[] = [], codigo = 'x') {
  const causa = { field: campo, code: codigo, message: 'Recusa', identificadores };
  const nomear = lugarDaCausaNaPublicacao(CRONOGRAMA, (tipoFaseId) => NOMES[tipoFaseId]);
  return nomear(campo, codigo, causa);
}

describe('lugarDaCausaNaPublicacao', () => {
  it.each([
    ['ato.tipoAtoCodigo', 'Tipo de ato'],
    ['periodoInscricaoInicio', 'Início do período de inscrição'],
    ['/preenchimentoDasVagas/regraDeOcupacao', 'Regra de ocupação das vagas'],
    ['/preenchimentoDasVagas/ordemDeOcupacao/0', 'Ordem de ocupação, linha 1'],
    ['preenchimentoDasVagas.quadroDeRemanejamento[2].destinos', 'Quadro de remanejamento, linha 3'],
    ['preenchimentoDasVagas', 'Preenchimento das vagas'],
    ['provaPresencial.municipios', 'Prova presencial'],
  ])('dá a %s o nome «%s»', (campo, esperado) => {
    expect(lugar(campo)).toBe(esperado);
  });

  it('reconhece a prova presencial também pelo código', () => {
    expect(lugar('outro', [], 'ProvaPresencial.MunicipioRepetido')).toBe('Prova presencial');
  });

  it('acha a fase pelo identificador, não pela posição', () => {
    expect(lugar('fases[0].fim', [daFase('CLASSIFICACAO')])).toBe('2. Classificação — Fim');
  });

  it('acha a etapa pelo identificador, com o nome que a tela dá à etapa sem nome', () => {
    expect(lugar('/cronograma/etapas/0/notaMinima', [daEtapa('etapa-1')])).toBe(
      'Etapa 2 — Nota mínima',
    );
  });

  it('nomeia o recurso da etapa pela posição de hoje', () => {
    expect(
      lugar('etapas[0].recursos[4].prazoValor', [daEtapa('etapa-1'), doRecurso('recurso-1')]),
    ).toMatch(/^Etapa 2 — Recurso 1 — /);
  });

  it('com o recurso regravado, fica na etapa', () => {
    expect(
      lugar('etapas[0].recursos[0].prazoValor', [daEtapa('etapa-0'), doRecurso('antigo')]),
    ).toBe('Prova objetiva');
  });

  it.each<[string, IdentificadorDoItem[]]>([
    ['fases[0].fim', []],
    ['fases[0].fim', [daFase('REMOVIDA')]],
    ['/classificacao/escalaNotaFinal', []],
  ])('não dá nome a %s sem lugar conhecido', (campo, identificadores) => {
    expect(lugar(campo, identificadores)).toBeUndefined();
  });
});
