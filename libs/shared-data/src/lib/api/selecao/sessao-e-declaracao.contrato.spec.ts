import { expect, it } from 'vitest';
import type { components } from './schema';

it('mantem a extensao local ate o contrato gerado incluir os campos', () => {
  const banca = {} as components['schemas']['DocumentoDaConfiguracaoBancas'];
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(banca.formaDaSessao).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(banca.declaracaoDeParticipacao).toBeUndefined();
});
