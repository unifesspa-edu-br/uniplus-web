import { expect, it } from 'vitest';
import type { components } from './schema';
import type {
  DocumentoDaConfiguracaoCronogramaFase,
  DocumentoDaConfiguracaoPublicacaoPrevista,
} from './campos-novos-da-configuracao';

it('mantem a extensao enquanto os campos nao estiverem no contrato gerado', () => {
  const publicacao = {} as components['schemas']['DocumentoDaConfiguracaoComunsPublicacaoPrevista'];
  const fase = {} as components['schemas']['DocumentoDaConfiguracaoCronogramaRegraRecurso'];
  const recurso = {} as components['schemas']['DocumentoDaConfiguracaoEtapasRecursoDaEtapa'];
  const etapa = {} as components['schemas']['DocumentoDaConfiguracaoEtapas'];
  const faseDoCronograma = {} as components['schemas']['DocumentoDaConfiguracaoCronogramaFase'];
  // @ts-expect-error O campo ainda nao existe no contrato gerado.
  expect(publicacao.bancaResponsavelChave).toBeUndefined();
  // @ts-expect-error O campo ainda nao existe no contrato gerado.
  expect(publicacao.bancasQuePublicamChaves).toBeUndefined();
  // @ts-expect-error O campo ainda nao existe no contrato gerado.
  expect(fase.formaDeAberturaDoRecurso).toBeUndefined();
  // @ts-expect-error O campo ainda nao existe no contrato gerado.
  expect(recurso.formaDeAberturaDoRecurso).toBeUndefined();
  // @ts-expect-error O campo ainda nao existe no contrato gerado.
  expect(etapa.regraDeDivisaoDeVotos).toBeUndefined();
  // @ts-expect-error A fase gerada nao aceita regra de divisao de votos.
  expect(faseDoCronograma.regraDeDivisaoDeVotos).toBeUndefined();
  const faseLocal = {} as DocumentoDaConfiguracaoCronogramaFase;
  // @ts-expect-error A fase local nao aceita regra de divisao de votos.
  expect(faseLocal.regraDeDivisaoDeVotos).toBeUndefined();
  // @ts-expect-error Uma publicacao nao aceita as duas formas ao mesmo tempo.
  const simultaneas: DocumentoDaConfiguracaoPublicacaoPrevista = {
    atoCodigo: 'ATO',
    bancaResponsavelChave: 'a',
    bancasQuePublicamChaves: ['b'],
  };
  expect(simultaneas.atoCodigo).toBe('ATO');
});
