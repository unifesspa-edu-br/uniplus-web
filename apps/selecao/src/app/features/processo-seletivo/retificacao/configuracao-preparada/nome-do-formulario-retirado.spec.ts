import { expect, it } from 'vitest';
import { reaplicarRetiradas } from './reaplicacao-das-retiradas';

it('descreve a retirada impedida de formulário sem título', () => {
  const base = {
    formato: 'uniplus.selecao.configuracao' as const,
    versaoFormato: 1 as const,
    formularios: [{ codigo: 'interno', titulo: '  ' }],
  };
  const resultado = reaplicarRetiradas(base, base, { ...base, formularios: [] }, () => false);
  expect(resultado.conflitos[0].nome).toBe('Formulário sem título informado');
});
