import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { reaplicarEdicoesDaConferencia } from './reaplicacao-da-conferencia';

const base: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  etapas: [{ chave: 'conferencia', nome: 'Conferência', faseProdutoraChave: 'fase' }],
  formularios: [{ codigo: 'FORMULARIO', titulo: 'Formulário' }],
};

it('reaplica vínculos e preserva os demais campos da nova base', () => {
  const editado = {
    ...base,
    etapas: [{ chave: 'conferencia', nome: 'Conferência', etapaProdutoraChave: 'etapa' }],
    formularios: [{ codigo: 'FORMULARIO', titulo: 'Formulário', etapaProdutoraChave: 'etapa' }],
  };
  const nova = {
    ...base,
    etapas: [
      {
        chave: 'conferencia',
        nome: 'Conferência',
        faseProdutoraChave: 'fase',
        campoFuturo: 'preservado',
      },
    ],
  };
  const resultado = reaplicarEdicoesDaConferencia(base, nova, editado);
  expect(resultado.conflitos).toEqual([]);
  expect(resultado.aplicar(nova).etapas?.[0]).toEqual({
    chave: 'conferencia',
    nome: 'Conferência',
    etapaProdutoraChave: 'etapa',
    campoFuturo: 'preservado',
  });
  expect(resultado.aplicar(nova).formularios?.[0].etapaProdutoraChave).toBe('etapa');
});

it('registra conflito quando a produtora mudou na nova base', () => {
  const editado = { ...base, etapas: [{ chave: 'conferencia', etapaProdutoraChave: 'etapa' }] };
  const nova = { ...base, etapas: [{ chave: 'conferencia', faseProdutoraChave: 'outra' }] };
  const resultado = reaplicarEdicoesDaConferencia(base, nova, editado);
  expect(resultado.conflitos).toEqual([
    { parte: 'etapa', chave: 'conferencia', nome: 'Conferência' },
  ]);
  expect(resultado.aplicar(nova).etapas).toEqual(nova.etapas);
});
