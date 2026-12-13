import type { DocumentoDaConfiguracaoRegraDeDeliberacao as Regra } from '@uniplus/shared-data/selecao';
import { comCampo } from './secao-do-documento';

export function retirarComposicaoOposta(
  regra: Regra,
  campo: 'integrantes' | 'faixaDeIntegrantes',
): Regra {
  return campo === 'integrantes'
    ? comCampo(regra, 'faixaDeIntegrantes', undefined)
    : comCampo(regra, 'integrantes', undefined);
}
