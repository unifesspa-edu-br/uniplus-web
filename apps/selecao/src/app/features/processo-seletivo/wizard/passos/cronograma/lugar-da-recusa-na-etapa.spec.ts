import { describe, expect, it } from 'vitest';
import { umaBancaDeclarada } from '../../shared/bancas/banca-declarada.testing';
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

describe('lugar da recusa na etapa: a banca da recusa', () => {
  const copia = {
    rotulo: 'Heteroidentificação',
    papel: null,
    exigeDuasOuMaisBancas: false,
    encerraRecursoNaPrimeiraInstancia: false,
  };
  const comBancas = umaEtapaDoCronograma({
    nome: 'Prova',
    bancas: [
      umaBancaDeclarada({
        identificadorLocal: 'banca-um',
        tipoBancaId: 'heteroidentificacao',
        copiaDoTipo: copia,
      }),
      umaBancaDeclarada({
        identificadorLocal: 'banca-dois',
        tipoBancaId: 'heteroidentificacao',
        copiaDoTipo: copia,
      }),
    ],
  });

  it('nomeia a banca que a recusa aponta, como o cartão dela mostra', () => {
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas[1].regraDeDeliberacao.quorum', [comBancas])).toBe(
      'Prova — Heteroidentificação 2 — Quórum',
    );
  });

  it('sem controle da regra, fica só com o nome da banca', () => {
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas[1]', [comBancas])).toBe(
      'Prova — Heteroidentificação 2',
    );
  });

  it('a regra inteira fica com o nome da banca, que não tem nome próprio', () => {
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas[1].regraDeDeliberacao', [comBancas])).toBe(
      'Prova — Heteroidentificação 2',
    );
  });

  it('bancas de tipos diferentes recebem o nome de cada uma', () => {
    const duas = umaEtapaDoCronograma({
      nome: 'Prova',
      bancas: [
        umaBancaDeclarada({
          identificadorLocal: 'banca-um',
          tipoBancaId: 'heteroidentificacao',
          copiaDoTipo: copia,
        }),
        umaBancaDeclarada({
          identificadorLocal: 'banca-dois',
          tipoBancaId: 'entrevista',
          copiaDoTipo: { ...copia, rotulo: 'Entrevista' },
        }),
      ],
    });
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas[1].regraDeDeliberacao.criterio', [duas])).toBe(
      'Prova — Entrevista 1 — Critério da votação',
    );
  });

  it('banca que saiu da lista deixa o lugar com o nome da etapa', () => {
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas[5].regraDeDeliberacao.quorum', [comBancas])).toBe(
      'Prova',
    );
  });

  it('banca sem cópia do tipo deixa o lugar com o nome da etapa', () => {
    const sem = umaEtapaDoCronograma({ nome: 'Prova', bancas: [umaBancaDeclarada()] });
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas[0].regraDeDeliberacao.quorum', [sem])).toBe(
      'Prova',
    );
  });

  it('a seção inteira fica com o nome da etapa', () => {
    expect(lugarDaRecusaNaEtapa('etapas[0].bancas', [comBancas])).toBe('Prova');
  });
});
