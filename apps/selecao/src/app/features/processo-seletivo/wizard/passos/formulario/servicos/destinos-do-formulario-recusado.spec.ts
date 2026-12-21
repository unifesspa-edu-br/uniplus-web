import { resolverDestinosDoFormulario } from './destinos-do-formulario-recusado';

it('reaproveita o destino de cada campo e distingue caminhos diferentes', () => {
  const resolver = resolverDestinosDoFormulario(undefined);
  const primeiro = resolver('nome');
  expect(primeiro).toEqual({ tipo: 'geral' });
  expect(resolver('nome')).toBe(primeiro);
  expect(resolver('faseId')).not.toBe(primeiro);
});
