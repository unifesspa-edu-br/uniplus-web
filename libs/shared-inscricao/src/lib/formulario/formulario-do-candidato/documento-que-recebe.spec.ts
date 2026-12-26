import { describe, expect, it } from 'vitest';

import { cartaoDoDocumento } from './documento-que-recebe';
import { chaveDaExigencia } from './documentos-avaliados';
import { campoDaExigencia } from './envio-de-documentos';
import { type ExigenciaPedida } from './regras-de-documentos';

const exigida = (
  exigenciaId: string,
  ocorrenciaId: string | null = null,
  ajustes: Partial<ExigenciaPedida> = {},
): ExigenciaPedida => ({
  chave: chaveDaExigencia({ exigenciaId, ocorrenciaId }),
  exigenciaId,
  tipoDocumentoCodigo: exigenciaId,
  exigenciaDeEnvioId: null,
  ocorrenciaId,
  enviavel: true,
  acoes: { podeEnviarArquivo: true },
  texto: exigenciaId,
  ...ajustes,
});

const lista = (...exigidas: ExigenciaPedida[]) => new Map(exigidas.map((e) => [e.chave, e]));

const DA_PESSOA = exigida('identidade', 'membro-2');
const DE_OUTRA = exigida('identidade', 'membro-1');
const USA_O_DA_PESSOA = exigida('parentesco', 'membro-2', { exigenciaDeEnvioId: 'identidade' });

describe('o cartão em que o arquivo do documento pedido se troca', () => {
  const exigidas = lista(DE_OUTRA, DA_PESSOA, USA_O_DA_PESSOA);

  it('é o do próprio documento, na pessoa pedida', () => {
    const campo = campoDaExigencia('identidade', 'membro-2');

    expect(cartaoDoDocumento(campo, exigidas)).toBe(campo);
  });

  it('é o de quem recebe o arquivo, na mesma pessoa', () => {
    const campo = campoDaExigencia('parentesco', 'membro-2');

    expect(cartaoDoDocumento(campo, exigidas)).toBe(campoDaExigencia('identidade', 'membro-2'));
  });

  it('é o do próprio documento quando a lista não mostra quem recebe', () => {
    const campo = campoDaExigencia('parentesco', 'membro-2');

    expect(cartaoDoDocumento(campo, lista(USA_O_DA_PESSOA))).toBe(campo);
  });

  it('não existe para o documento que a lista não pede', () => {
    expect(cartaoDoDocumento(campoDaExigencia('outro', null), exigidas)).toBeNull();
  });
});
