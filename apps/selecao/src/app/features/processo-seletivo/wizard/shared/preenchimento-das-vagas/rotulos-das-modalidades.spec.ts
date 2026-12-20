import { expect, it } from 'vitest';
import { rotulosDasModalidades } from './rotulos-das-modalidades';

it('associa cada código ao nome e aceita catálogo vazio', () => {
  expect(rotulosDasModalidades([{ codigo: 'A', nome: 'Ampla concorrência' }])).toEqual({
    A: 'Ampla concorrência',
  });
  expect(rotulosDasModalidades([])).toEqual({});
});
