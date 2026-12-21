import { describe, expect, it } from 'vitest';
import type { FaseDoCronograma } from '../../processo-seletivo.models';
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
