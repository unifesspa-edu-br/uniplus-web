import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { reaplicarEdicoesDaConferencia } from './configuracao-preparada/reaplicacao-da-conferencia';
import { reaplicarEdicoesDeBancasERecursos } from './configuracao-preparada/reaplicacao-de-bancas-e-recursos';

function documento(valor: string): DocumentoDaConfiguracao {
  return {
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    cronograma: { fases: [fase(valor)] },
    etapas: [etapa(valor)],
  };
}

function fase(valor: string) {
  return {
    chave: 'fase-tecnica',
    tipoFaseCodigo: 'CODIGO',
    noMesmoMomentoDaAnterior: false,
    etapaDePreAnaliseChave: valor,
    regraRecurso: { prazoValor: Number(valor) },
  };
}

function etapa(valor: string) {
  return {
    chave: 'etapa-tecnica',
    faseProdutoraChave: valor,
    recursos: [{ prazoValor: Number(valor) }],
  };
}

it('descreve conflitos de conferência sem expor chaves', () => {
  const resultado = reaplicarEdicoesDaConferencia(documento('1'), documento('2'), documento('3'));
  expect(resultado.conflitos.map((item) => item.nome)).toEqual([
    'Fase sem nome informado',
    'Etapa sem nome informado',
  ]);
});

it('descreve conflitos de recursos sem expor códigos ou chaves', () => {
  const resultado = reaplicarEdicoesDeBancasERecursos(
    documento('1'),
    documento('2'),
    documento('3'),
  );
  expect(resultado.conflitos.map((item) => item.nome)).toEqual([
    'Fase sem nome informado',
    'Etapa sem nome informado',
  ]);
});
