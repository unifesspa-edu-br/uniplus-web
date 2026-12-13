import { expect, it } from 'vitest';
import { formatoCompativel } from './formato-compativel';

it('aceita o formato e a versão do contrato', () => {
  expect(formatoCompativel({ formato: 'uniplus.selecao.configuracao', versaoFormato: 1 })).toBe(
    true,
  );
});

it('recusa formato ou versão incompatível', () => {
  expect(formatoCompativel({ formato: 'outro', versaoFormato: 1 })).toBe(false);
  expect(formatoCompativel({ formato: 'uniplus.selecao.configuracao', versaoFormato: 2 })).toBe(
    false,
  );
});
