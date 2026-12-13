import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { reaplicarEdicoesDaConferencia } from './reaplicacao-da-conferencia';

const base: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  formularios: [{ codigo: 'CODIGO_INTERNO', etapaProdutoraChave: 'primeira' }],
};

it('descreve o formulário sem expor seu código quando falta o título', () => {
  const nova = {
    ...base,
    formularios: [{ codigo: 'CODIGO_INTERNO', etapaProdutoraChave: 'segunda' }],
  };
  const editada = {
    ...base,
    formularios: [{ codigo: 'CODIGO_INTERNO', etapaProdutoraChave: 'terceira' }],
  };
  const resultado = reaplicarEdicoesDaConferencia(base, nova, editada);
  expect(resultado.conflitos[0]?.nome).toBe('Formulário sem título informado');
});
