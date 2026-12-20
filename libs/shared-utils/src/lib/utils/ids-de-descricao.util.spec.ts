import { expect, it } from 'vitest';
import { idsDeDescricao } from './ids-de-descricao.util';

it('retorna null sem identificadores', () => {
  expect(idsDeDescricao()).toBeNull();
});

it('ignora identificadores nulos e vazios', () => {
  expect(idsDeDescricao(null, '', null)).toBeNull();
});

it('retorna um identificador', () => {
  expect(idsDeDescricao('primeiro')).toBe('primeiro');
});

it('separa dois identificadores com espaço', () => {
  expect(idsDeDescricao('primeiro', 'segundo')).toBe('primeiro segundo');
});

it('preserva a ordem dos identificadores', () => {
  expect(idsDeDescricao('segundo', null, '', 'primeiro')).toBe('segundo primeiro');
});
