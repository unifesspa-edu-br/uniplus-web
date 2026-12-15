import { expect, it } from 'vitest';
import { OperadorDaCondicao } from '@uniplus/shared-data/selecao';
import type { InclusaoEmConflito } from './conflitos-com-edicao';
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

it('identifica a banca na disputa pela ordem dos itens', () => {
  const itens = [
    { chave: 'item-um', texto: 'Um' },
    { chave: 'item-dois', texto: 'Dois' },
    { chave: 'item-tres', texto: 'Três' },
  ];
  const original = { ...banca, tipoBancaNome: 'Documental', itensDeConferencia: itens };
  const nova = { ...original, itensDeConferencia: [itens[1], itens[0], itens[2]] };
  const editada = { ...original, itensDeConferencia: [itens[0], itens[2], itens[1]] };
  const conflitos: import('./conflitos-com-edicao').InclusaoEmConflito[] = [];
  reaplicarItensDeConferencia([original, nova, editada], nova, conflitos);
  expect(conflitos.map((conflito) => conflito.nome)).toEqual(['Documental']);
});

it('reaplica e compara os três estados de condições por valor', () => {
  const condicao = {
    codigoDoDado: 'DADO',
    operador: OperadorDaCondicao.IGUAL,
    valor: true,
  } as const;
  const estados = [undefined, [], [[condicao]]] as const;
  const comCondicoes = (condicoes: (typeof estados)[number]) => ({
    ...banca,
    itensDeConferencia: [
      { chave: 'item', texto: 'Documento', ...(condicoes === undefined ? {} : { condicoes }) },
    ],
  });
  for (const anterior of estados) {
    for (const editado of estados) {
      const original = comCondicoes(anterior);
      const edicao = comCondicoes(editado);
      const conflitos: InclusaoEmConflito[] = [];
      const resultado = reaplicarItensDeConferencia(
        [original, original, edicao],
        original,
        conflitos,
      );
      expect(resultado.itensDeConferencia?.[0].condicoes).toEqual(editado);
      expect(conflitos).toEqual([]);
    }
  }
  const omitido = comCondicoes(undefined);
  const nulo = {
    ...omitido,
    itensDeConferencia: [{ chave: 'item', texto: 'Documento', condicoes: null }],
  } as unknown as typeof omitido;
  const conflitos: InclusaoEmConflito[] = [];
  const resultado = reaplicarItensDeConferencia(
    [omitido, comCondicoes([]), nulo],
    comCondicoes([]),
    conflitos,
  );
  expect(resultado.itensDeConferencia?.[0].condicoes).toEqual([]);
  expect(conflitos).toEqual([]);
});

it('detecta conflito entre alterações de condições e reconhece listas iguais por valor', () => {
  const item = { chave: 'item', texto: 'Documento' };
  const original = { ...banca, itensDeConferencia: [item] };
  const nova = { ...banca, itensDeConferencia: [{ ...item, condicoes: [] }] };
  const condicao = {
    codigoDoDado: 'DADO',
    operador: OperadorDaCondicao.IGUAL,
    valor: true,
  };
  const editada = { ...banca, itensDeConferencia: [{ ...item, condicoes: [[condicao]] }] };
  const conflitos: InclusaoEmConflito[] = [];
  expect(reaplicarItensDeConferencia([original, nova, editada], nova, conflitos)).toEqual(nova);
  expect(conflitos).toContainEqual({ parte: 'banca', chave: 'item', nome: 'Documento' });
  const mesmaEdicao = {
    ...banca,
    itensDeConferencia: [{ ...item, condicoes: [[{ ...condicao }]] }],
  };
  const semConflitos: InclusaoEmConflito[] = [];
  expect(
    reaplicarItensDeConferencia([original, mesmaEdicao, editada], mesmaEdicao, semConflitos),
  ).toEqual(mesmaEdicao);
  expect(semConflitos).toEqual([]);
});
