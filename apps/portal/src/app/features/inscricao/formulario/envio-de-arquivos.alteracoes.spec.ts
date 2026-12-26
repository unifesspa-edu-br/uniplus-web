import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { okResult } from '@uniplus/shared-testing';

import type { EnvioDeDocumentosDoProcesso } from './envio-com-descarte';
import {
  ALVO,
  configurarEnvio,
  criarApiSimulada,
  DESTINO,
  falhaDaApi,
  prepararCaminhoFeliz,
  PROCESSO,
} from './envio-de-documentos-da-inscricao.testing';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';

describe('o que o envio confirmou e retirou nesta página', () => {
  const api = criarApiSimulada();
  const upload = { enviar: vi.fn() };
  const laudo = new File(['%PDF-1.7'], 'laudo.pdf', { type: 'application/pdf' });
  let envio: EnvioDeDocumentosDoProcesso;
  const enviarOLaudo = () => envio.enviar(ALVO, laudo, vi.fn());

  beforeEach(() => {
    vi.resetAllMocks();
    prepararCaminhoFeliz(api, upload);
    configurarEnvio(api, upload);
    envio = TestBed.inject(EnvioDeDocumentosDaInscricao).paraOProcesso(PROCESSO);
  });

  it('registra o arquivo confirmado e, depois, a retirada dele', async () => {
    api.removerArquivoDeDocumento.mockReturnValue(of(okResult(undefined)));

    await enviarOLaudo();
    expect([...envio.alteracoes()]).toEqual([[DESTINO.arquivoId, { tipo: 'CONFIRMADO' }]]);

    await envio.remover(DESTINO.arquivoId);
    expect([...envio.alteracoes()]).toEqual([[DESTINO.arquivoId, { tipo: 'RETIRADO' }]]);
  });

  it('retirar de novo o mesmo arquivo cria outro registro', async () => {
    api.removerArquivoDeDocumento.mockReturnValue(of(okResult(undefined)));
    await envio.remover(DESTINO.arquivoId);
    const primeiro = envio.alteracoes().get(DESTINO.arquivoId);

    await envio.remover(DESTINO.arquivoId);

    expect(envio.alteracoes().get(DESTINO.arquivoId)).toEqual(primeiro);
    expect(envio.alteracoes().get(DESTINO.arquivoId)).not.toBe(primeiro);
  });

  it('não registra o que a API recusou', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValue(of(falhaDaApi(422)));
    api.removerArquivoDeDocumento.mockReturnValue(of(falhaDaApi(422)));

    await enviarOLaudo();
    await envio.remover('arquivo-da-avaliacao');

    expect(envio.alteracoes().size).toBe(0);
  });

  it('esquece as alterações junto com o que foi enviado', async () => {
    await enviarOLaudo();

    envio.esquecerOQueFoiEnviado();

    expect(envio.alteracoes().size).toBe(0);
  });
});
