import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EVENTO_CODIGO_INICIAL_EXECUTADO,
  EVENTO_FALHA_NA_ABERTURA,
  avisarFalhaNaAbertura,
  informarCodigoInicialExecutado,
} from './abertura-do-aplicativo';

describe('abertura do aplicativo', () => {
  afterEach(() => vi.restoreAllMocks());

  it('emite o evento de código inicial executado no documento', () => {
    const documento = document.implementation.createHTMLDocument('teste');
    const ouvinte = vi.fn();
    documento.addEventListener(EVENTO_CODIGO_INICIAL_EXECUTADO, ouvinte);

    informarCodigoInicialExecutado(documento);

    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  it('mostra o erro no console e emite o evento de falha na abertura', () => {
    const documento = document.implementation.createHTMLDocument('teste');
    const ouvinte = vi.fn();
    const erro = new Error('configuração fictícia inválida');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    documento.addEventListener(EVENTO_FALHA_NA_ABERTURA, ouvinte);

    avisarFalhaNaAbertura(documento, erro);

    expect(consoleError).toHaveBeenCalledWith(erro);
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });
});
