import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult } from '@uniplus/shared-core/http';
import { okResult } from '@uniplus/shared-testing';

import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import {
  ALVO,
  CONFIRMADO,
  DESTINO,
  FALHA_NO_ARMAZENAMENTO,
  PROCESSO,
  chavesEnviadas,
  configurarEnvio,
  criarApiSimulada,
  falhaDaApi,
  prepararCaminhoFeliz,
} from './envio-de-documentos-da-inscricao.testing';

const CODIGO_AUSENTE = 'uniplus.selecao.inscricao.correcao_pendente_nao_encontrada';

describe('descarte de alterações de arquivos', () => {
  const api = { ...criarApiSimulada(), descartarAlteracoesDeArquivos: vi.fn() };
  const upload = { enviar: vi.fn() };
  const envio = () => TestBed.inject(EnvioDeDocumentosDaInscricao).paraOProcesso(PROCESSO);

  beforeEach(() => {
    vi.clearAllMocks();
    configurarEnvio(api, upload);
    prepararCaminhoFeliz(api, upload);
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(okResult(undefined)));
  });

  it('esquece arquivos confirmados e avança a revisão ao descartar', async () => {
    const documentos = envio();
    await documentos.enviar(ALVO, new File(['arquivo'], 'arquivo.pdf'), vi.fn());
    const revisao = documentos.mudancas();
    expect(documentos.arquivos()).toHaveLength(1);
    expect(await documentos.descartarAlteracoes()).toEqual({ ok: true });
    expect(documentos.arquivos()).toEqual([]);
    expect(documentos.mudancas()).toBe(revisao + 1);
  });

  it('depois do descarte, repetir o mesmo arquivo pede nova URL em vez de confirmar o identificador velho', async () => {
    const documentos = envio();
    const arquivo = new File(['arquivo'], 'arquivo.pdf');
    api.iniciarEnvioDeDocumento.mockReturnValueOnce(of(okResult(DESTINO)));
    api.iniciarEnvioDeDocumento.mockReturnValueOnce(
      of(okResult({ ...DESTINO, arquivoId: 'arquivo-2' })),
    );
    api.confirmarEnvioDeDocumento.mockReturnValueOnce(of(falhaDaApi(500)));
    expect(await documentos.enviar(ALVO, arquivo, vi.fn())).toMatchObject({ ok: false });
    expect(await documentos.descartarAlteracoes()).toEqual({ ok: true });
    await documentos.enviar(ALVO, arquivo, vi.fn());
    const chaves = chavesEnviadas(api.iniciarEnvioDeDocumento, 2);
    expect(chaves[1]).not.toBe(chaves[0]);
    expect(upload.enviar).toHaveBeenCalledTimes(2);
    expect(api.confirmarEnvioDeDocumento.mock.calls.map((chamada) => chamada[1])).toEqual([
      'arquivo-1',
      'arquivo-2',
    ]);
  });

  it('o 404 de correção pendente não encontrada também esquece as tentativas', async () => {
    const documentos = envio();
    const arquivo = new File(['arquivo'], 'arquivo.pdf');
    api.confirmarEnvioDeDocumento.mockReturnValueOnce(of(falhaDaApi(500)));
    await documentos.enviar(ALVO, arquivo, vi.fn());
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(404, CODIGO_AUSENTE)));
    expect(await documentos.descartarAlteracoes()).toEqual({ ok: true });
    await documentos.enviar(ALVO, arquivo, vi.fn());
    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledTimes(2);
    expect(upload.enviar).toHaveBeenCalledTimes(2);
  });

  it('remover de novo depois do descarte manda chave nova', async () => {
    api.removerArquivoDeDocumento.mockReturnValue(of(falhaDaApi(0)));
    const documentos = envio();
    await documentos.remover('arquivo-1');
    expect(await documentos.descartarAlteracoes()).toEqual({ ok: true });
    await documentos.remover('arquivo-1');
    const [primeira, segunda] = chavesEnviadas(api.removerArquivoDeDocumento, 2);
    expect(segunda).not.toBe(primeira);
  });

  it('o 404 de correção pendente não encontrada também esquece a chave de remoção', async () => {
    api.removerArquivoDeDocumento.mockReturnValue(of(falhaDaApi(0)));
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(404, CODIGO_AUSENTE)));
    const documentos = envio();
    await documentos.remover('arquivo-1');
    expect(await documentos.descartarAlteracoes()).toEqual({ ok: true });
    await documentos.remover('arquivo-1');
    const [primeira, segunda] = chavesEnviadas(api.removerArquivoDeDocumento, 2);
    expect(segunda).not.toBe(primeira);
  });

  it.each([409, 0])('o descarte com resposta %i mantém a chave de remoção', async (status) => {
    api.removerArquivoDeDocumento.mockReturnValue(of(falhaDaApi(0)));
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(status)));
    const documentos = envio();
    await documentos.remover('arquivo-1');
    expect(await documentos.descartarAlteracoes()).toMatchObject({ ok: false });
    await documentos.remover('arquivo-1');
    const [primeira, segunda] = chavesEnviadas(api.removerArquivoDeDocumento, 2);
    expect(segunda).toBe(primeira);
  });

  it('a recusa 409 mantém a tentativa e a confirmação segue com o identificador antigo', async () => {
    const documentos = envio();
    const arquivo = new File(['arquivo'], 'arquivo.pdf');
    api.confirmarEnvioDeDocumento.mockReturnValueOnce(of(falhaDaApi(500)));
    await documentos.enviar(ALVO, arquivo, vi.fn());
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(409)));
    expect(await documentos.descartarAlteracoes()).toMatchObject({ ok: false });
    expect(await documentos.enviar(ALVO, arquivo, vi.fn())).toMatchObject({ ok: true });
    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledTimes(1);
    expect(upload.enviar).toHaveBeenCalledTimes(1);
    expect(api.confirmarEnvioDeDocumento.mock.calls.map((chamada) => chamada[1])).toEqual([
      'arquivo-1',
      'arquivo-1',
    ]);
  });

  it('aceita o descarte já realizado em outra aba', async () => {
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(404, CODIGO_AUSENTE)));
    const documentos = envio();
    expect(await documentos.descartarAlteracoes()).toEqual({ ok: true });
    expect(documentos.mudancas()).toBe(1);
  });

  it('recusa outro 404 sem esquecer arquivos ou avançar a revisão', async () => {
    const documentos = envio();
    await documentos.enviar(ALVO, new File(['arquivo'], 'arquivo.pdf'), vi.fn());
    const revisao = documentos.mudancas();
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(404, 'outro')));
    expect(await documentos.descartarAlteracoes()).toMatchObject({ ok: false });
    expect(documentos.arquivos()).toHaveLength(1);
    expect(documentos.mudancas()).toBe(revisao);
  });

  it.each([409, 0])('recusa e avança a revisão quando a resposta é %i', async (status) => {
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(status)));
    const documentos = envio();
    const resultado = await documentos.descartarAlteracoes();
    expect(resultado).toMatchObject({ ok: false, mensagem: expect.any(String) });
    expect(documentos.mudancas()).toBe(1);
  });

  it('sem resposta, esquecer o envio retira o arquivo e repetir pede nova URL', async () => {
    const documentos = envio();
    const arquivo = new File(['arquivo'], 'arquivo.pdf');
    await documentos.enviar(ALVO, arquivo, vi.fn());
    api.confirmarEnvioDeDocumento.mockReturnValueOnce(of(falhaDaApi(500)));
    await documentos.enviar(ALVO, arquivo, vi.fn());
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(0)));
    expect(await documentos.descartarAlteracoes()).toMatchObject({ ok: false });
    expect(documentos.arquivos()).toHaveLength(1);
    documentos.esquecerOQueFoiEnviado();
    expect(documentos.arquivos()).toEqual([]);
    await documentos.enviar(ALVO, arquivo, vi.fn());
    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledTimes(3);
    expect(upload.enviar).toHaveBeenCalledTimes(3);
  });

  it('a resposta 5xx mantém os arquivos e avança a revisão', async () => {
    const documentos = envio();
    await documentos.enviar(ALVO, new File(['arquivo'], 'arquivo.pdf'), vi.fn());
    const revisao = documentos.mudancas();
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(503)));
    expect(await documentos.descartarAlteracoes()).toMatchObject({ ok: false });
    expect(documentos.arquivos()).toHaveLength(1);
    expect(documentos.mudancas()).toBe(revisao + 1);
  });

  it('mostra a mensagem padrão quando não há resposta', async () => {
    api.descartarAlteracoesDeArquivos.mockReturnValue(of(falhaDaApi(0)));
    expect(await envio().descartarAlteracoes()).toEqual({
      ok: false,
      mensagem: FALHA_NO_ARMAZENAMENTO,
    });
  });

  it('permanece ocupado durante o descarte', async () => {
    const resposta = new Subject<ApiResult<void>>();
    api.descartarAlteracoesDeArquivos.mockReturnValue(resposta);
    const documentos = envio();
    const pendente = documentos.descartarAlteracoes();
    expect(documentos.ocupado()).toBe(true);
    await Promise.resolve();
    resposta.next(okResult(undefined));
    await pendente;
    expect(documentos.ocupado()).toBe(false);
  });

  it('espera a confirmação em andamento antes de descartar', async () => {
    const resposta = new Subject<ApiResult<typeof CONFIRMADO>>();
    let confirmarIniciada!: () => void;
    const confirmacaoIniciada = new Promise<void>((resolve) => {
      confirmarIniciada = resolve;
    });
    api.confirmarEnvioDeDocumento.mockImplementation(() => {
      confirmarIniciada();
      return resposta;
    });
    const documentos = envio();
    const enviado = documentos.enviar(ALVO, new File(['arquivo'], 'arquivo.pdf'), vi.fn());
    await confirmacaoIniciada;
    const descartado = documentos.descartarAlteracoes();
    expect(api.descartarAlteracoesDeArquivos).not.toHaveBeenCalled();
    resposta.next(okResult(CONFIRMADO));
    await enviado;
    await descartado;
    expect(documentos.arquivos()).toEqual([]);
  });
});
