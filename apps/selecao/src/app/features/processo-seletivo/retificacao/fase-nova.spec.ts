import { expect, it } from 'vitest';
import { faseEmConsulta } from './consulta-da-fase';

it('permite editar fase nova mesmo sem andamento publicado', () => {
  const base = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 } as const;
  expect(faseEmConsulta(null, 'nova', base)).toBe(false);
});

it('mantém fase publicada sem andamento em consulta', () => {
  const base = {
    formato: 'uniplus.selecao.configuracao' as const,
    versaoFormato: 1 as const,
    cronograma: {
      fases: [{ chave: 'publicada', tipoFaseCodigo: 'TIPO', noMesmoMomentoDaAnterior: false }],
    },
  };
  expect(faseEmConsulta(null, 'publicada', base)).toBe(true);
});
