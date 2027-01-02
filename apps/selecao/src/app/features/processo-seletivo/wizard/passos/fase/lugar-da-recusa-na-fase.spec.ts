import { describe, expect, it } from 'vitest';
import type { FaseDoCronograma } from '../../processo-seletivo.models';
import { umaBancaRequeridaDaFase } from '../../shared/bancas/banca-declarada.testing';
import { lugarDaRecusaNaFase } from './lugar-da-recusa-na-fase';

const fase: FaseDoCronograma = {
  tipoFaseId: 'inscricao',
  codigo: 'INSCRICAO',
  ordem: 2,
  inicio: null,
  fim: null,
  noMesmoMomentoDaAnterior: false,
  produtos: [],
  unidadeResponsavelId: null,
  bancasRequeridas: [],
  regraRecurso: null,
  regraDeHomologacao: null,
  congelados: null,
};
const nome = (item: FaseDoCronograma) => `${item.ordem}. ${item.tipoFaseId}`;

describe('lugar da recusa na fase', () => {
  it.each([
    ['fases[0].fim', '2. inscricao — Fim'],
    ['fases[0].produtos[1].atoCodigo', '2. inscricao — Publicação 2'],
    ['fases[0].produtos[1]', '2. inscricao — Publicação 2'],
    ['fases[0].regraRecurso.prazoValor', '2. inscricao — Prazo de interposição (valor)'],
    ['fases[0].produtos[1].papel', '2. inscricao — Publicação 2 — Papel'],
    [
      'fases[0].regraDeHomologacao.resultadoAtoCodigo',
      '2. inscricao — Resultado que publica a lista de inscrições homologadas',
    ],
    ['fases[0].regraDeHomologacao.alternativas[1]', '2. inscricao — Alternativa 2'],
    [
      'fases[0].regraDeHomologacao.alternativas[1].condicoes[0].tipo',
      '2. inscricao — Alternativa 2 — Condição 1 — Tipo da condição',
    ],
    ['fases[0].regraDeHomologacao.alternativas[1].condicoes', '2. inscricao'],
    ['fases[0].regraDeHomologacao.alternativas[9]', '2. inscricao — Alternativa 10'],
    [
      'fases[0].regraDeHomologacao.alternativas[1].condicoes[0].edicaoDoExame',
      '2. inscricao — Alternativa 2 — Condição 1 — Edição do exame',
    ],
    [
      'fases[0].regraDeHomologacao.alternativas[1].condicoes[0].motivoDesfavoravelCodigo',
      '2. inscricao — Alternativa 2 — Condição 1 — Motivo desfavorável',
    ],
    [
      'fases[0].regraDeHomologacao.alternativas[1].condicoes[0].enquadramento',
      '2. inscricao — Alternativa 2 — Condição 1 — Para quem a condição vale (opcional)',
    ],
    ['fases[0].regraDeHomologacao.alternativas', '2. inscricao'],
    ['fases[0].regraDeHomologacao', '2. inscricao'],
    ['fases[0].bancasRequeridas', '2. inscricao'],
    ['fases[0].produtos', '2. inscricao'],
    ['fases[0]', '2. inscricao'],
  ])('identifica %s', (campo, esperado) => {
    expect(lugarDaRecusaNaFase(campo, [fase], nome)).toBe(esperado);
  });
  it('usa a fase enviada mesmo quando a ordem atual mudou', () => {
    expect(lugarDaRecusaNaFase('fases[0].inicio', [fase], nome)).toBe('2. inscricao — Início');
  });
  it.each(['fases[1].fim', 'etapas[0].fim'])('ignora %s', (campo) => {
    expect(lugarDaRecusaNaFase(campo, [fase], nome)).toBeUndefined();
  });
});

describe('lugar da recusa na fase: a banca da recusa', () => {
  const copia = {
    rotulo: 'Heteroidentificação',
    papel: null,
    exigeDuasOuMaisBancas: false,
    encerraRecursoNaPrimeiraInstancia: false,
  };
  const comBancas: FaseDoCronograma = {
    ...fase,
    bancasRequeridas: [
      umaBancaRequeridaDaFase({
        identificadorLocal: 'banca-um',
        tipoBancaId: 'heteroidentificacao',
        copiaDoTipo: copia,
      }),
      umaBancaRequeridaDaFase({
        identificadorLocal: 'banca-dois',
        tipoBancaId: 'heteroidentificacao',
        copiaDoTipo: copia,
      }),
    ],
  };

  it('nomeia a banca que a recusa aponta, como o cartão dela mostra', () => {
    expect(
      lugarDaRecusaNaFase(
        'fases[0].bancasRequeridas[1].regraDeDeliberacao.quorum',
        [comBancas],
        nome,
      ),
    ).toBe('2. inscricao — Heteroidentificação 2 — Quórum');
  });

  it('sem controle da regra, fica só com o nome da banca', () => {
    expect(lugarDaRecusaNaFase('fases[0].bancasRequeridas[1]', [comBancas], nome)).toBe(
      '2. inscricao — Heteroidentificação 2',
    );
  });

  it('a regra inteira fica com o nome da banca, que não tem nome próprio', () => {
    expect(
      lugarDaRecusaNaFase('fases[0].bancasRequeridas[1].regraDeDeliberacao', [comBancas], nome),
    ).toBe('2. inscricao — Heteroidentificação 2');
  });

  it('bancas de tipos diferentes recebem o nome de cada uma', () => {
    const duas = {
      ...comBancas,
      bancasRequeridas: [
        umaBancaRequeridaDaFase({
          identificadorLocal: 'banca-um',
          tipoBancaId: 'heteroidentificacao',
          copiaDoTipo: copia,
        }),
        umaBancaRequeridaDaFase({
          identificadorLocal: 'banca-dois',
          tipoBancaId: 'entrevista',
          copiaDoTipo: { ...copia, rotulo: 'Entrevista' },
        }),
      ],
    };
    expect(
      lugarDaRecusaNaFase('fases[0].bancasRequeridas[1].regraDeDeliberacao.criterio', [duas], nome),
    ).toBe('2. inscricao — Entrevista 1 — Critério da votação');
  });

  it('as categorias de candidatos atendidos têm nome na tela', () => {
    expect(
      lugarDaRecusaNaFase('fases[0].bancasRequeridas[1].categoriasDocumentoIds', [comBancas], nome),
    ).toBe('2. inscricao — Heteroidentificação 2 — Candidatos atendidos');
  });

  it('banca que saiu da lista deixa o lugar com o nome da fase', () => {
    expect(
      lugarDaRecusaNaFase(
        'fases[0].bancasRequeridas[5].regraDeDeliberacao.quorum',
        [comBancas],
        nome,
      ),
    ).toBe('2. inscricao');
  });

  it('banca sem cópia do tipo deixa o lugar com o nome da fase', () => {
    const sem = { ...comBancas, bancasRequeridas: [umaBancaRequeridaDaFase()] };
    expect(
      lugarDaRecusaNaFase('fases[0].bancasRequeridas[0].regraDeDeliberacao.quorum', [sem], nome),
    ).toBe('2. inscricao');
  });

  it('a seção inteira fica com o nome da fase', () => {
    expect(lugarDaRecusaNaFase('fases[0].bancasRequeridas', [comBancas], nome)).toBe(
      '2. inscricao',
    );
  });
});
