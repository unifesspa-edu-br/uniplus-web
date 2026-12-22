import { describe, expect, it } from 'vitest';
import { FormaDeComprovacaoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

import { incorporarConfiguracaoPreparada } from './incorporar-configuracao-preparada';

const FASE = {
  chave: 'fase_habilitacao',
  tipoFaseCodigo: 'HABILITACAO',
  noMesmoMomentoDaAnterior: false,
};
const HISTORICO = { chave: 'exigencia_historico', faseChave: FASE.chave, obrigatorio: true };
const REGRA_DO_HISTORICO = {
  forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO,
  exigenciaChave: HISTORICO.chave,
};

function documento(partes: Partial<DocumentoDaConfiguracao> = {}): DocumentoDaConfiguracao {
  return { formato: 'uniplus.selecao.configuracao', versaoFormato: 1, ...partes };
}

const BASE = documento({
  cronograma: { fases: [] },
  documentosExigidos: { exigencias: [HISTORICO], regrasDeComprovacao: [REGRA_DO_HISTORICO] },
});

function preparada(exigenciaDeEnvioChave: string) {
  const escolaPublica = {
    chave: 'exigencia_escola_publica',
    faseChave: FASE.chave,
    obrigatorio: true,
    exigenciaDeEnvioChave,
  };
  return documento({
    cronograma: { fases: [FASE] },
    documentosExigidos: {
      exigencias: [HISTORICO, escolaPublica],
      regrasDeComprovacao: [
        REGRA_DO_HISTORICO,
        {
          forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO,
          exigenciaChave: escolaPublica.chave,
        },
      ],
    },
  });
}

describe('Arquivo de configuração com exigência que usa o envio de outra', () => {
  it('inclui a exigência que indica outra já publicada, com o vínculo', () => {
    const resultado = incorporarConfiguracaoPreparada(BASE, BASE, preparada(HISTORICO.chave));

    const exigencias =
      'documento' in resultado ? resultado.documento.documentosExigidos?.exigencias : undefined;
    expect(exigencias?.map((item) => item.exigenciaDeEnvioChave)).toEqual([
      undefined,
      HISTORICO.chave,
    ]);
  });

  it('recusa o arquivo que indica uma exigência que não existe', () => {
    const resultado = incorporarConfiguracaoPreparada(BASE, BASE, preparada('exigencia_ausente'));

    expect(resultado).toHaveProperty('recusas');
  });
});
