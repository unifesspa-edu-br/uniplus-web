import type { IdentificadorDoItem } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import {
  umaBancaDeclarada,
  umaBancaRequeridaDaFase,
} from '../../shared/bancas/banca-declarada.testing';
import { umaEtapaDoCronograma, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { umaFaseDoCronograma } from '../../shared/fase-do-cronograma.testing';
import { lugarDaCausaNaPublicacao } from './lugar-da-causa-na-publicacao';

const COPIA_HETERO = {
  rotulo: 'Heteroidentificação',
  papel: null,
  exigeDuasOuMaisBancas: false,
  encerraRecursoNaPrimeiraInstancia: false,
};

const CRONOGRAMA = {
  fases: [
    umaFaseDoCronograma({
      codigo: 'INSCRICAO',
      tipoFaseId: 'f1',
      ordem: 1,
      bancasRequeridas: [
        umaBancaRequeridaDaFase({
          id: 'id-aaa',
          identificadorLocal: 'banca-um',
          tipoBancaId: 'heteroidentificacao',
          copiaDoTipo: COPIA_HETERO,
        }),
        umaBancaRequeridaDaFase({
          id: 'id-bbb',
          identificadorLocal: 'banca-dois',
          tipoBancaId: 'heteroidentificacao',
          copiaDoTipo: COPIA_HETERO,
        }),
        umaBancaRequeridaDaFase({
          id: 'id-ccc',
          identificadorLocal: 'banca-tres',
          tipoBancaId: 'entrevista',
          copiaDoTipo: { ...COPIA_HETERO, rotulo: 'Entrevista' },
        }),
        umaBancaRequeridaDaFase({ id: 'id-ddd', identificadorLocal: 'banca-quatro' }),
      ],
    }),
    umaFaseDoCronograma({ codigo: 'CLASSIFICACAO', tipoFaseId: 'f2', ordem: 2 }),
  ],
  etapas: [
    umaEtapaDoCronograma({
      id: 'etapa-0',
      nome: 'Prova objetiva',
      bancas: [
        umaBancaDeclarada({
          id: 'id-eee',
          identificadorLocal: 'banca-um',
          tipoBancaId: 'entrevista',
          copiaDoTipo: { ...COPIA_HETERO, rotulo: 'Entrevista' },
        }),
        umaBancaDeclarada({
          id: 'id-fff',
          identificadorLocal: 'banca-dois',
          tipoBancaId: 'heteroidentificacao',
          copiaDoTipo: COPIA_HETERO,
        }),
        umaBancaDeclarada({ id: 'id-ggg', identificadorLocal: 'banca-tres' }),
      ],
    }),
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
const daBancaDaFase = (identificador: string) => ({ lista: 'bancasRequeridas', identificador });
const daBancaDaEtapa = (identificador: string) => ({ lista: 'bancas', identificador });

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

describe('lugarDaCausaNaPublicacao: a banca da causa', () => {
  it('nomeia a banca que a causa aponta, como o cartão dela mostra', () => {
    expect(
      lugar('fases[0].bancasRequeridas[1].regraDeDeliberacao.quorum', [
        daFase('INSCRICAO'),
        daBancaDaFase('id-bbb'),
      ]),
    ).toBe('1. Inscrição — Heteroidentificação 2 — Quórum');
  });

  it('sem controle da regra, fica só com o nome da banca', () => {
    expect(
      lugar('fases[0].bancasRequeridas[1]', [daFase('INSCRICAO'), daBancaDaFase('id-bbb')]),
    ).toBe('1. Inscrição — Heteroidentificação 2');
  });

  it('a regra inteira fica só com o nome da banca', () => {
    expect(
      lugar('fases[0].bancasRequeridas[1].regraDeDeliberacao', [
        daFase('INSCRICAO'),
        daBancaDaFase('id-bbb'),
      ]),
    ).toBe('1. Inscrição — Heteroidentificação 2');
  });

  it('bancas de tipos diferentes recebem o nome de cada uma', () => {
    expect(
      lugar('fases[0].bancasRequeridas[2].regraDeDeliberacao.quorum', [
        daFase('INSCRICAO'),
        daBancaDaFase('id-ccc'),
      ]),
    ).toBe('1. Inscrição — Entrevista 1 — Quórum');
  });

  it('banca sem cópia do tipo deixa o lugar com o nome da fase', () => {
    expect(
      lugar('fases[0].bancasRequeridas[3].regraDeDeliberacao.quorum', [
        daFase('INSCRICAO'),
        daBancaDaFase('id-ddd'),
      ]),
    ).toBe('1. Inscrição');
  });

  it('banca que não está mais na tela deixa o lugar com o nome da fase', () => {
    expect(
      lugar('fases[0].bancasRequeridas[1].regraDeDeliberacao.quorum', [
        daFase('INSCRICAO'),
        daBancaDaFase('id-que-saiu'),
      ]),
    ).toBe('1. Inscrição');
  });

  it('nomeia a banca da etapa como o cartão dela mostra', () => {
    expect(
      lugar('etapas[0].bancas[1].regraDeDeliberacao.quorum', [
        daEtapa('etapa-0'),
        daBancaDaEtapa('id-fff'),
      ]),
    ).toBe('Prova objetiva — Heteroidentificação 1 — Quórum');
  });

  it('sem controle da regra na etapa, fica só com o nome da banca', () => {
    expect(lugar('etapas[0].bancas[1]', [daEtapa('etapa-0'), daBancaDaEtapa('id-fff')])).toBe(
      'Prova objetiva — Heteroidentificação 1',
    );
  });

  it('banca sem cópia do tipo na etapa deixa o lugar com o nome da etapa', () => {
    expect(
      lugar('etapas[0].bancas[2].regraDeDeliberacao.quorum', [
        daEtapa('etapa-0'),
        daBancaDaEtapa('id-ggg'),
      ]),
    ).toBe('Prova objetiva');
  });

  it('banca que não está mais na tela na etapa deixa o lugar com o nome da etapa', () => {
    expect(
      lugar('etapas[0].bancas[1].regraDeDeliberacao.quorum', [
        daEtapa('etapa-0'),
        daBancaDaEtapa('id-que-saiu'),
      ]),
    ).toBe('Prova objetiva');
  });
});
