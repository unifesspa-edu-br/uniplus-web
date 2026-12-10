import { AplicabilidadeCodigo, OperadorCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { rotulado } from '../enum-da-resposta.testing';
import { exigenciasDaFase } from './consulta-das-exigencias';
import { comando, detalheDaApi, exigenciaDaApi } from './exigencias.testing';
import { exigenciasDe } from './leitura-das-exigencias';

describe('persistência de exigências do mesmo tipo', () => {
  it('lê e envia cada chave com suas próprias condições', () => {
    const regras = ['SIM', 'NAO'].map((valor, indice) =>
      exigenciaDaApi({
        chave: `exigencia_${indice}`,
        aplicabilidade: {
          tipo: { codigo: AplicabilidadeCodigo.CONDICIONAL, rotulo: 'Condicional' },
          condicoes: [
            {
              id: `condicao_${indice}`,
              clausula: 1,
              dado: 'RENDA',
              operador: rotulado(OperadorCodigo.IGUAL),
              valor,
            },
          ],
        },
      }),
    );
    const lido = exigenciasDe(detalheDaApi(regras));
    const documentos = exigenciasDaFase(lido, 'HABILITACAO');
    expect(documentos.map((item) => item.condicoes[0].valor)).toEqual(['SIM', 'NAO']);
    const enviado = comando(lido);
    expect(enviado.map((item) => item.documento?.chave)).toEqual(['exigencia_0', 'exigencia_1']);
    expect(enviado.map((item) => item.documento?.aplicabilidade?.condicoes?.[0].valor)).toEqual([
      'SIM',
      'NAO',
    ]);
  });
});
