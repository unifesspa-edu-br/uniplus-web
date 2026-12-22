import { describe, expect, it } from 'vitest';

import { comAlcanceDeTodasAsFases, valendoEmTodasAsFases } from './alcance-das-exigencias';
import { comExigencia } from './exigencias-documentais';
import { comando, detalheDaApi, exigencia, exigenciaDaApi, rascunho } from './exigencias.testing';
import { exigenciasDe } from './leitura-das-exigencias';

const RECEBE = 'exigencia_historico';

function lido() {
  return exigenciasDe(
    detalheDaApi([
      exigenciaDaApi({ chave: RECEBE }),
      exigenciaDaApi({ chave: 'exigencia_escola_publica', exigenciaDeEnvioChave: RECEBE }),
    ]),
  );
}

describe('Conservação da exigência que recebe o arquivo', () => {
  it('devolve na gravação o mesmo vínculo que leu', () => {
    const documentos = comando(lido()).map((regra) => regra.documento);

    expect(documentos[1]?.exigenciaDeEnvioChave).toBe(RECEBE);
  });

  it('omite o campo da exigência que pede o próprio arquivo', () => {
    const documentos = comando(lido()).map((regra) => regra.documento);

    expect(documentos[0]).not.toHaveProperty('exigenciaDeEnvioChave');
  });

  it('mantém o vínculo quando outro campo da exigência muda', () => {
    const atual = lido();
    const [, dependente] = atual.regrasDeComprovacao;
    const documento = dependente.documento;
    if (documento === null) throw new Error('A regra não tem documento.');

    const alterado = comExigencia(atual, dependente.identificadorNoRascunho, {
      ...documento,
      obrigatorio: false,
    });

    expect(comando(alterado)[1].documento?.exigenciaDeEnvioChave).toBe(RECEBE);
  });

  it('não leva o vínculo para a cópia da exigência em outra fase', () => {
    const atual = {
      ...rascunho(exigencia({ exigenciaDeEnvioChave: RECEBE })),
      emTodasAsFases: [exigencia().tipoDocumentoId],
    };

    const completas = comAlcanceDeTodasAsFases(atual, ['HABILITACAO', 'ISENCAO']);

    expect(completas.regrasDeComprovacao.map((r) => r.documento?.exigenciaDeEnvioChave)).toEqual([
      RECEBE,
      null,
    ]);
  });

  it('ao valer em todas as fases, cada declaração mantém o próprio vínculo', () => {
    const daHabilitacao = exigencia({ chave: 'exigencia_a', exigenciaDeEnvioChave: RECEBE });
    const daIsencao = exigencia({ chave: 'exigencia_b', faseCodigo: 'ISENCAO' });
    const atual = rascunho(daHabilitacao, daIsencao);

    const alinhadas = valendoEmTodasAsFases(atual, daHabilitacao.tipoDocumentoId, {
      fases: ['HABILITACAO', 'ISENCAO'],
      faseAberta: 'HABILITACAO',
      modelo: daHabilitacao,
      repeticao: null,
      restricao: undefined,
    });

    expect(alinhadas.regrasDeComprovacao.map((r) => r.documento?.exigenciaDeEnvioChave)).toEqual([
      RECEBE,
      null,
    ]);
  });
});
