import {
  ConsequenciaDoDescumprimentoCodigo,
  FormaDeComprovacaoCodigo,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { comando, detalheDaApi, exigenciaDaApi, grupoDaApi } from './exigencias.testing';
import { exigenciasDe } from './leitura-das-exigencias';

describe('consequência sem efeito no resultado', () => {
  it('lê e regrava a escolha da exigência e do grupo', () => {
    const codigo = ConsequenciaDoDescumprimentoCodigo.SEM_EFEITO_NO_RESULTADO;
    const consequencia = { codigo, rotulo: 'Sem efeito no resultado' };
    const documento = exigenciaDaApi({
      indeferimento: { consequenciaDoDescumprimento: consequencia },
    });
    const grupo = {
      ...grupoDaApi([documento]),
      forma: {
        codigo: FormaDeComprovacaoCodigo.QUANTIDADE_MINIMA_DE_ITENS,
        rotulo: 'Quantidade mínima',
      },
      indeferimento: { consequenciaDoDescumprimento: consequencia, basesLegais: [] },
    };
    const lidas = exigenciasDe(detalheDaApi([documento, grupo]));
    expect(lidas.regrasDeComprovacao[0].documento?.consequenciaIndeferimento).toBe(codigo);
    expect(lidas.regrasDeComprovacao[1].consequencia).toBe(codigo);
    const gravadas = comando(lidas);
    expect(gravadas[0].documento?.indeferimento?.consequenciaDoDescumprimento).toBe(codigo);
    expect(gravadas[1].indeferimento?.consequenciaDoDescumprimento).toBe(codigo);
  });
});
