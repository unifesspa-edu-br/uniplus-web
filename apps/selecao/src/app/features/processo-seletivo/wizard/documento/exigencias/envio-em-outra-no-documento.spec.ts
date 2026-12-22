import { describe, expect, it } from 'vitest';

import {
  comDocumento,
  comDocumentosExigidos,
  comRegra,
  idaEVolta,
  secaoDe,
} from './exigencias.testing';

const RECEBE = { chave: 'exigencia_historico', tipoDocumentoCodigo: 'HISTORICO' };
const USA = {
  chave: 'exigencia_escola_publica',
  tipoDocumentoCodigo: 'HISTORICO',
  exigenciaDeEnvioChave: RECEBE.chave,
};

function documento() {
  return comDocumentosExigidos({
    exigencias: [
      { ...RECEBE, faseChave: 'fase_habilitacao', obrigatorio: true },
      { ...USA, faseChave: 'fase_habilitacao', obrigatorio: true },
    ],
    regrasDeComprovacao: [
      { forma: 'DOCUMENTO', exigenciaChave: RECEBE.chave },
      { forma: 'DOCUMENTO', exigenciaChave: USA.chave },
    ],
  });
}

function vinculos(resultado: ReturnType<typeof documento>) {
  return secaoDe(resultado).exigencias?.map((item) => item.exigenciaDeEnvioChave);
}

describe('A exigência que recebe o arquivo no documento da configuração', () => {
  it('volta ao documento como foi lida', () => {
    expect(vinculos(idaEVolta(documento()))).toEqual([undefined, RECEBE.chave]);
  });

  it('sai do documento quando a exigência volta ao próprio envio', () => {
    const resultado = idaEVolta(documento(), (atual) =>
      comRegra(atual, 1, (regra) => comDocumento(regra, { exigenciaDeEnvioChave: null })),
    );

    expect(secaoDe(resultado).exigencias?.[1]).not.toHaveProperty('exigenciaDeEnvioChave');
  });
});
