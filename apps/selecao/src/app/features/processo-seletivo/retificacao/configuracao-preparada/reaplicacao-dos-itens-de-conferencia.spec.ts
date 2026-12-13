import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { reaplicarItensDeConferencia } from './reaplicacao-dos-itens-de-conferencia';

const banca: DocumentoDaConfiguracaoBanca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  itensDeConferencia: [
    { chave: 'primeiro', texto: 'Primeiro' },
    { chave: 'segundo', texto: 'Segundo' },
  ],
};

it('reaplica alteração e ordem preservando campo desconhecido', () => {
  const nova = {
    ...banca,
    itensDeConferencia: [
      { ...{ chave: 'primeiro', texto: 'Primeiro' }, futuro: 'valor' },
      { chave: 'segundo', texto: 'Segundo' },
    ],
  };
  const editada = {
    ...banca,
    itensDeConferencia: [
      { chave: 'segundo', texto: 'Segundo' },
      { ...{ chave: 'primeiro', texto: 'Primeiro' }, texto: 'Alterado' },
    ],
  };
  const conflitos: import('./conflitos-com-edicao').InclusaoEmConflito[] = [];
  const resultado = reaplicarItensDeConferencia([banca, nova, editada], nova, conflitos);
  expect(conflitos).toEqual([]);
  expect(resultado.itensDeConferencia).toEqual([
    { chave: 'segundo', texto: 'Segundo' },
    { chave: 'primeiro', texto: 'Alterado', futuro: 'valor' },
  ]);
});

it('registra conflito pela chave do item', () => {
  const nova = { ...banca, itensDeConferencia: [{ chave: 'primeiro', texto: 'Mudou' }] };
  const editada = { ...banca, itensDeConferencia: [{ chave: 'primeiro', texto: 'Editado' }] };
  const conflitos: import('./conflitos-com-edicao').InclusaoEmConflito[] = [];
  const resultado = reaplicarItensDeConferencia([banca, nova, editada], nova, conflitos);
  expect(conflitos).toContainEqual({ parte: 'banca', chave: 'primeiro', nome: 'Editado' });
  expect(resultado.itensDeConferencia?.[0].texto).toBe('Mudou');
});

it('conserva a ordem editada quando a nova base acrescenta um item', () => {
  const primeiro = { chave: 'primeiro', texto: 'Primeiro' };
  const segundo = { chave: 'segundo', texto: 'Segundo' };
  const terceiro = { chave: 'terceiro', texto: 'Terceiro' };
  const nova = { ...banca, itensDeConferencia: [primeiro, segundo, terceiro] };
  const editada = { ...banca, itensDeConferencia: [segundo, primeiro] };
  const conflitos: import('./conflitos-com-edicao').InclusaoEmConflito[] = [];
  const resultado = reaplicarItensDeConferencia([banca, nova, editada], nova, conflitos);
  expect(resultado.itensDeConferencia).toEqual([segundo, primeiro, terceiro]);
  expect(conflitos).toEqual([]);
});
