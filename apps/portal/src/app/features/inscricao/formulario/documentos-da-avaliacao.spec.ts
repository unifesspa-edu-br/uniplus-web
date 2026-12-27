import { describe, expect, it } from 'vitest';

import {
  ATENDIDO,
  documentoPedido,
  documentosDaFase,
} from '../convocacao/documentos-da-convocacao.testing';
import { apresentarDocumentos } from './documentos-da-avaliacao';

describe('a situação do documento na tela', () => {
  const situacaoDe = (ajustes: Parameters<typeof documentoPedido>[1]) =>
    apresentarDocumentos(documentosDaFase(documentoPedido('Laudo médico', ajustes))).fases[0]
      .documentos[0].situacao;

  it('do documento atendido, diz que foi enviado', () => {
    expect(situacaoDe(ATENDIDO)).toEqual({ rotulo: 'Enviado', variante: 'success' });
  });

  it('das outras situações, usa o texto que a API manda', () => {
    expect(situacaoDe({})).toEqual({ rotulo: 'Pendente', variante: 'warning' });
  });

  it('do facultativo sem arquivo, diz que não foi enviado', () => {
    const documento = apresentarDocumentos(
      documentosDaFase(documentoPedido('Declaração', { obrigatorio: false })),
    ).fases[0].documentos[0];
    expect(documento).toMatchObject({
      situacao: { rotulo: 'Não enviado', variante: 'neutral' },
      exigido: true,
      atendido: false,
    });
  });

  describe('do documento que o conjunto já atendido dispensa', () => {
    const NAO_PRECISA = { rotulo: 'Não é preciso enviar', variante: 'neutral' };
    const PENDENTE = { rotulo: 'Pendente', variante: 'warning' };
    const dispensado = { dispensadoPeloGrupo: true };
    const usaOArquivoDoLaudo = (ajustes: Parameters<typeof documentoPedido>[1] = {}) =>
      documentoPedido('Perícia', { exigenciaDeEnvioId: 'exigencia-Laudo médico', ...ajustes });
    const situacaoDoLaudo = (...outros: ReturnType<typeof documentoPedido>[]) => {
      const fases = documentosDaFase(documentoPedido('Laudo médico', dispensado), ...outros);
      return apresentarDocumentos(fases).fases[0].documentos[0];
    };

    it('diz que não é preciso enviar, sem mudar o que é exigido e atendido', () => {
      expect(situacaoDoLaudo()).toMatchObject({
        situacao: NAO_PRECISA,
        exigido: true,
        atendido: false,
      });
    });

    it('continua pendente se outro documento ainda pedido usa o arquivo dele', () => {
      expect(situacaoDoLaudo(usaOArquivoDoLaudo()).situacao).toEqual(PENDENTE);
    });

    it('não é preciso enviar se quem usa o arquivo dele também está dispensado', () => {
      expect(situacaoDoLaudo(usaOArquivoDoLaudo(dispensado)).situacao).toEqual(NAO_PRECISA);
    });

    it('não considera quem usa o arquivo de outra ocorrência', () => {
      const deOutraPessoa = usaOArquivoDoLaudo({ ocorrenciaId: 'o2' });

      expect(situacaoDoLaudo(deOutraPessoa).situacao).toEqual(NAO_PRECISA);
    });
  });
});
