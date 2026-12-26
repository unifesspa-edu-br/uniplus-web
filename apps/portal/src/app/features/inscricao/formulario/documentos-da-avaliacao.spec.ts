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
});
