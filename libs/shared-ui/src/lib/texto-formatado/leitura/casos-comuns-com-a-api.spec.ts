// @vitest-environment node
import { describe, expect, it } from 'vitest';
import contrato from './casos-comuns-com-a-api.json';
import { lerTexto } from './ler-texto';

describe('casos comuns com a API', () => {
  for (const caso of contrato.casos) {
    it(caso.nome, () => {
      expect(
        lerTexto(caso.texto).avisos.map(({ linha, mensagem }) => ({ linha, motivo: mensagem })),
      ).toEqual(caso.recusas);
    });
  }
});
