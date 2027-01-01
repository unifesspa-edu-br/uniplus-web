import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { okResult } from '@uniplus/shared-testing';

import type { EnvioComDescarte } from './envio-com-descarte';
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
  let envio: EnvioComDescarte;
  const enviarOLaudo = () => envio.enviar(ALVO, laudo, vi.fn());

  beforeEach(() => {
    vi.resetAllMocks();
    prepararCaminhoFeliz(api, upload);
    configurarEnvio(api, upload);
    envio = TestBed.inject(EnvioDeDocumentosDaInscricao).paraOProcesso(
      PROCESSO,
    ) as EnvioComDescarte;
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
    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('conta o arquivo assim que a API devolve o destino, mesmo sem confirmação', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValue(of(falhaDaApi(422)));

    await enviarOLaudo();

    expect(envio.alterouArquivosNestaAba()).toBe(true);
    envio.retirarArquivos([DESTINO.arquivoId]);
    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('não conta quando o início do envio é recusado', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(of(falhaDaApi(422)));

    await enviarOLaudo();

    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('conta o início sem resposta, até a pessoa descartar o que enviou', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(of(falhaDaApi(503)));

    await enviarOLaudo();

    expect(envio.alterouArquivosNestaAba()).toBe(true);
    envio.esquecerOQueFoiEnviado();
    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('depois do início sem resposta, o sucesso passa a contar pelo arquivo', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValueOnce(of(falhaDaApi(503)));
    await enviarOLaudo();

    await enviarOLaudo();

    expect(envio.alterouArquivosNestaAba()).toBe(true);
    envio.retirarArquivos([DESTINO.arquivoId]);
    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('deixa de contar o início sem resposta quando a nova tentativa é recusada', async () => {
    api.iniciarEnvioDeDocumento
      .mockReturnValueOnce(of(falhaDaApi(503)))
      .mockReturnValueOnce(of(falhaDaApi(422)));
    await enviarOLaudo();

    await enviarOLaudo();

    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('conta o arquivo removido no sucesso e na falta de resposta conclusiva', async () => {
    api.removerArquivoDeDocumento.mockReturnValueOnce(of(okResult(undefined)));
    await envio.remover(DESTINO.arquivoId);
    expect(envio.alterouArquivosNestaAba()).toBe(true);
    envio.retirarArquivos([DESTINO.arquivoId]);
    expect(envio.alterouArquivosNestaAba()).toBe(false);

    api.removerArquivoDeDocumento.mockReturnValueOnce(of(falhaDaApi(503)));
    await envio.remover('arquivo-2');

    expect(envio.alterouArquivosNestaAba()).toBe(true);
  });

  it('continua contando ao adotar os documentos do servidor', async () => {
    await enviarOLaudo();

    envio.adotarDocumentosDoServidor();

    expect(envio.alterouArquivosNestaAba()).toBe(true);
  });

  it('tira da lista e das alterações o arquivo retirado em outra aba, sem contar mudança', async () => {
    await enviarOLaudo();
    const mudancas = envio.mudancas();

    envio.retirarArquivos([DESTINO.arquivoId]);

    expect(envio.arquivos()).toEqual([]);
    expect(envio.alteracoes().get(DESTINO.arquivoId)).toEqual({ tipo: 'RETIRADO' });
    expect(envio.alterouArquivosNestaAba()).toBe(false);
    expect(envio.mudancas()).toBe(mudancas);
  });

  it('marca como retirado um arquivo que veio do servidor', () => {
    envio.retirarArquivos(['arquivo-do-servidor']);

    expect(envio.alteracoes().get('arquivo-do-servidor')).toEqual({ tipo: 'RETIRADO' });
    expect(envio.alterouArquivosNestaAba()).toBe(false);
  });

  it('mantém como alteração desta aba o arquivo retirado após remoção sem resposta', async () => {
    await enviarOLaudo();
    api.removerArquivoDeDocumento.mockReturnValueOnce(of(falhaDaApi(503)));
    await envio.remover(DESTINO.arquivoId);

    const destaAba = envio.retirarArquivos([DESTINO.arquivoId]);

    expect([...destaAba]).toEqual([DESTINO.arquivoId]);
    expect(envio.arquivos()).toEqual([]);
    expect(envio.alteracoes().get(DESTINO.arquivoId)).toEqual({ tipo: 'RETIRADO' });
    expect(envio.alterouArquivosNestaAba()).toBe(true);
  });
});
