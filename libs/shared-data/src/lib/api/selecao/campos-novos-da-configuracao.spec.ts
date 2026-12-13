import { expect, it } from 'vitest';
import type { components } from './schema';

type BancaGerada = components['schemas']['DocumentoDaConfiguracaoBancas'];
type RegraGerada = components['schemas']['DocumentoDaConfiguracaoBancasRegraDeDeliberacao'];

it('mantem a extensao enquanto os campos nao estiverem no contrato gerado', () => {
  const banca = {} as BancaGerada;
  const regra = {} as RegraGerada;
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(banca.modalidadesDaConvocacao).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(banca.limiteDeCadastrosPorAvaliador).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(banca.formaDeAtribuicaoAosAvaliadores).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(regra.faixaDeIntegrantes).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(regra.temVicePresidente).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(regra.minimoDeIntegrantesExigido).toBeUndefined();
});
