import { expect, test } from '@playwright/test';
import { resolverOferta } from '../cliente/ofertas-do-cenario';

const oferta = {
  ofertaCursoOrigemId: 'fisica',
  nome: 'Física',
  cursoNome: ' FISICA ',
  cursoGrau: ' LICENCIATURA ',
  unidadeOfertanteNome: ' Instituto de CIÊNCIAS EXATAS ',
  cidadeDoLocalDeOferta: '',
  regimeDeTurno: '',
  turnos: [],
};

test('compara nomes com acentos, cedilha, caixa e espaços nas bordas', () => {
  expect(resolverOferta('FISICA_LIC_ICE', [oferta])).toBe('fisica');
});

test('recusa nomes diferentes mesmo após normalização', () => {
  expect(() => resolverOferta('FISICA_LIC_ICE', [{ ...oferta, cursoNome: 'Química' }])).toThrow(
    /não encontrada/,
  );
});
