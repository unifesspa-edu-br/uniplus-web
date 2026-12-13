import { expect, it } from 'vitest';
import { DocumentoDaConfiguracaoEtapasCarater } from './schema';
import type { components } from './schema';

it('mantem as extensoes ate que o contrato gerado as forneca', () => {
  const etapa = {} as components['schemas']['DocumentoDaConfiguracaoEtapas'];
  const fase = {} as components['schemas']['DocumentoDaConfiguracaoCronogramaFase'];
  const formulario = {} as components['schemas']['DocumentoDaConfiguracaoFormulario'];
  const banca = {} as components['schemas']['DocumentoDaConfiguracaoBancas'];
  // @ts-expect-error O contrato gerado ainda nao contem o valor.
  expect(DocumentoDaConfiguracaoEtapasCarater.CONFERENCIA).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(etapa.faseProdutoraChave).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(etapa.etapaProdutoraChave).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(etapa.etapaDePreAnaliseChave).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(fase.etapaDePreAnaliseChave).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(formulario.etapaProdutoraChave).toBeUndefined();
  // @ts-expect-error O contrato gerado ainda nao contem o campo.
  expect(banca.itensDeConferencia).toBeUndefined();
});
