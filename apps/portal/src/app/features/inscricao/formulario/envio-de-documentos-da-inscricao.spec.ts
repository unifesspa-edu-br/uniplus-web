import { HttpEventType, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { InscricoesApi } from '@uniplus/shared-data/selecao';
import { errorResult, mockProblemDetails, okResult } from '@uniplus/shared-testing';
import type { AlvoDoEnvio } from '@uniplus/shared-inscricao/formulario';

import { CONFIRMADO } from './envio-de-documentos-da-inscricao.testing';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';

const PROCESSO = 'processo-1';
const ALVO: AlvoDoEnvio = { chave: 'e1:', exigenciaId: 'e1', ocorrenciaId: null, nome: 'Laudo' };
const DESTINO = {
  arquivoId: 'arquivo-1',
  apresentacaoId: 'apresentacao-1',
  urlUpload: 'http://storage/laudo',
  contentTypeExigido: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};

const DA_EXIGENCIA = {
  field: 'exigenciaId',
  code: 'uniplus.validacao.inexistente',
  message: 'A exigência informada não existe.',
};
const DO_TAMANHO = {
  field: 'tamanhoBytes',
  code: 'uniplus.validacao.fora_do_limite',
  message: 'O arquivo excede o tamanho permitido.',
};
const DE_CAMINHO_INDEXADO = {
  field: 'arquivos[0].nome',
  code: 'uniplus.validacao.obrigatorio',
  message: 'Informe o nome do arquivo.',
};
const SEM_CAMPO = {
  code: 'uniplus.selecao.documento_da_inscricao.formato_nao_aceito_pela_exigencia',
  message: 'O formato do arquivo não é aceito pela exigência.',
};

/** A recusa 422 da API com as causas dadas em `errors[]`. */
const recusaCom = (...errors: { field?: string; code: string; message: string }[]) =>
  errorResult(mockProblemDetails({ status: 422, title: 'Dados inválidos', errors }));

const recusaSemNovaTentativa = (mensagem: string) => ({
  ok: false,
  mensagem,
  podeTentarDeNovo: false,
});

describe('Envio dos documentos da inscrição', () => {
  const api = {
    iniciarEnvioDeDocumento: vi.fn(),
    confirmarEnvioDeDocumento: vi.fn(),
    removerArquivoDeDocumento: vi.fn(),
    obterAcessoDoArquivo: vi.fn(),
  };
  const upload = { enviar: vi.fn() };
  const andamento = vi.fn();
  const laudo = new File(['%PDF-1.7'], 'laudo.pdf', { type: 'application/pdf' });

  const envio = () => TestBed.inject(EnvioDeDocumentosDaInscricao).paraOProcesso(PROCESSO);

  beforeEach(() => {
    vi.resetAllMocks();
    api.iniciarEnvioDeDocumento.mockReturnValue(of(okResult(DESTINO)));
    api.confirmarEnvioDeDocumento.mockReturnValue(of(okResult(CONFIRMADO)));
    upload.enviar.mockReturnValue(
      of({ type: HttpEventType.Response, headers: new HttpHeaders({ ETag: '"abc123"' }) }),
    );
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDaInscricao,
        { provide: InscricoesApi, useValue: api },
        { provide: SignedUploadClient, useValue: upload },
      ],
    });
  });

  it('guarda o nome do arquivo escolhido pelo id dele, mesmo sem chegar a confirmar', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValue(of(errorResult(mockProblemDetails())));
    const doProcesso = envio();

    await doProcesso.enviar(ALVO, laudo, andamento);

    expect([...doProcesso.nomesEscolhidos()]).toEqual([['arquivo-1', 'laudo.pdf']]);
  });

  it('o nome do arquivo não vai à API nem ao armazenamento do navegador', async () => {
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    const doProcesso = envio();

    await doProcesso.enviar(ALVO, laudo, andamento);

    // O corpo exato dos pedidos: nem o nome do arquivo nem o próprio arquivo vão neles.
    expect(api.iniciarEnvioDeDocumento.mock.calls[0][1]).toStrictEqual({
      exigenciaId: 'e1',
      ocorrenciaId: null,
      apresentacaoId: null,
      tipoDeMidia: 'application/pdf',
      tamanhoBytes: laudo.size,
    });
    expect(api.confirmarEnvioDeDocumento.mock.calls[0][2]).toStrictEqual({ etag: '"abc123"' });
    expect(gravar).not.toHaveBeenCalled();
    gravar.mockRestore();
  });

  it('esquece os nomes junto com o que foi enviado', async () => {
    const doProcesso = envio();
    await doProcesso.enviar(ALVO, laudo, andamento);

    doProcesso.esquecerOQueFoiEnviado();

    expect(doProcesso.nomesEscolhidos().size).toBe(0);
  });

  it('inicia, envia os bytes à URL assinada e confirma, nesta ordem', async () => {
    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledWith(
      PROCESSO,
      expect.objectContaining({
        exigenciaId: 'e1',
        tipoDeMidia: 'application/pdf',
        tamanhoBytes: laudo.size,
      }),
      expect.anything(),
    );
    expect(upload.enviar).toHaveBeenCalledWith(DESTINO.urlUpload, laudo, 'application/pdf');
    expect(api.confirmarEnvioDeDocumento).toHaveBeenCalledWith(
      'processo-1',
      'arquivo-1',
      { etag: '"abc123"' },
      expect.anything(),
    );
    expect(desfecho).toMatchObject({ ok: true, arquivo: { arquivoId: 'arquivo-1', chave: 'e1:' } });
    expect(andamento.mock.calls.map(([fase]) => fase)).toEqual([
      'iniciando',
      'enviando',
      'enviando',
      'confirmando',
    ]);
  });

  it('resposta do PUT sem ETag é falha do envio: não confirma e a nova tentativa envia de novo', async () => {
    upload.enviar.mockReturnValueOnce(
      of({ type: HttpEventType.Response, headers: new HttpHeaders() }),
    );
    const envioDoProcesso = envio();

    const primeira = await envioDoProcesso.enviar(ALVO, laudo, andamento);
    const segunda = await envioDoProcesso.enviar(ALVO, laudo, andamento);

    expect(primeira).toMatchObject({ ok: false, podeTentarDeNovo: true });
    expect(segunda.ok).toBe(true);
    expect(upload.enviar).toHaveBeenCalledTimes(2);
    expect(api.confirmarEnvioDeDocumento).toHaveBeenCalledTimes(1);
  });

  it('ETag vazio impede a confirmação e permite tentar novamente', async () => {
    upload.enviar.mockReturnValueOnce(
      of({ type: HttpEventType.Response, headers: new HttpHeaders({ ETag: '' }) }),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toMatchObject({ ok: false, podeTentarDeNovo: true });
    expect(api.confirmarEnvioDeDocumento).not.toHaveBeenCalled();
  });

  it('confirmação que falha por erro do servidor: a nova tentativa só confirma, sem repetir o envio', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValueOnce(
      of(errorResult(mockProblemDetails({ status: 503, title: 'Antivírus indisponível' }))),
    );
    const envioDoProcesso = envio();

    const primeira = await envioDoProcesso.enviar(ALVO, laudo, andamento);
    const segunda = await envioDoProcesso.enviar(ALVO, laudo, andamento);

    expect(primeira).toMatchObject({ ok: false, podeTentarDeNovo: true });
    expect(segunda.ok).toBe(true);
    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledTimes(1);
    expect(upload.enviar).toHaveBeenCalledTimes(1);
    expect(api.confirmarEnvioDeDocumento).toHaveBeenCalledTimes(2);
    expect(api.confirmarEnvioDeDocumento.mock.calls.map((chamada) => chamada[2])).toEqual([
      { etag: '"abc123"' },
      { etag: '"abc123"' },
    ]);
  });

  it('conta cada chamada que avança a revisão da inscrição, inclusive remover arquivo que veio da avaliação', async () => {
    api.removerArquivoDeDocumento.mockReturnValue(of(okResult(undefined)));
    const envioDoProcesso = envio();

    await envioDoProcesso.enviar(ALVO, laudo, andamento);
    await envioDoProcesso.remover('arquivo-da-avaliacao');

    // Iniciar, confirmar e remover avançam a revisão da inscrição.
    expect(envioDoProcesso.mudancas()).toBe(3);
  });

  it('resposta inconclusiva também faz a página reler a revisão, porque o servidor pode ter aplicado o comando', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValueOnce(
      of(errorResult(mockProblemDetails({ status: 503, title: 'Indisponível' }))),
    );
    api.removerArquivoDeDocumento.mockReturnValueOnce(
      of(errorResult(mockProblemDetails({ status: 503, title: 'Indisponível' }))),
    );
    const envioDoProcesso = envio();

    await envioDoProcesso.enviar(ALVO, laudo, andamento);
    await envioDoProcesso.remover('arquivo-x');

    expect(envioDoProcesso.mudancas()).toBe(2);
  });

  it('guarda o arquivo confirmado e o tira quando é removido', async () => {
    api.removerArquivoDeDocumento.mockReturnValue(of(okResult(undefined)));
    const envioDoProcesso = envio();

    await envioDoProcesso.enviar(ALVO, laudo, andamento);
    expect(envioDoProcesso.arquivos().map((a) => a.arquivoId)).toEqual(['arquivo-1']);
    expect(envioDoProcesso.arquivos()[0].rotulo).toBe('Arquivo 3');
    expect(envioDoProcesso.arquivos()[0].acoes.podeRemover).toBe(CONFIRMADO.acoes.podeRemover);

    await envioDoProcesso.remover('arquivo-1');
    expect(envioDoProcesso.arquivos()).toEqual([]);
  });

  it('inscrição alterada por outra gravação durante o envio: oferece nova tentativa', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValueOnce(
      of(
        errorResult(
          mockProblemDetails({
            status: 409,
            code: 'uniplus.selecao.documento_da_inscricao.inscricao_alterada',
          }),
        ),
      ),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toMatchObject({ ok: false, podeTentarDeNovo: true });
  });

  it('processo ocupado por outra operação: oferece nova tentativa', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(
      of(
        errorResult(
          mockProblemDetails({ status: 503, code: 'uniplus.concorrencia.espera_esgotada' }),
        ),
      ),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toMatchObject({ ok: false, podeTentarDeNovo: true });
  });

  it('arquivo recusado pela exigência não oferece nova tentativa', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(
      of(errorResult(mockProblemDetails({ status: 422, title: 'Formato não aceito' }))),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toMatchObject({ ok: false, podeTentarDeNovo: false });
    expect(upload.enviar).not.toHaveBeenCalled();
  });

  it('mostra o título da recusa que aponta a exigência inexistente', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(of(recusaCom(DA_EXIGENCIA)));

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toEqual(recusaSemNovaTentativa('Dados inválidos'));
    expect(upload.enviar).not.toHaveBeenCalled();
  });

  it('ao iniciar, mostra o título com causas da exigência e do tamanho', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(of(recusaCom(DA_EXIGENCIA, DO_TAMANHO)));

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toEqual(recusaSemNovaTentativa('Dados inválidos'));
  });

  it('ao confirmar, mostra o título com causas de vários campos', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValue(
      of(recusaCom(DO_TAMANHO, SEM_CAMPO, DA_EXIGENCIA)),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toEqual(recusaSemNovaTentativa('Dados inválidos'));
  });

  it('ao iniciar, mostra o título sem causa da exigência', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(
      of(recusaCom(DO_TAMANHO, DE_CAMINHO_INDEXADO, SEM_CAMPO)),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toEqual(recusaSemNovaTentativa('Dados inválidos'));
  });

  it('ao confirmar, mostra o título de recusa sem tratamento próprio e sem causa da exigência', async () => {
    api.confirmarEnvioDeDocumento.mockReturnValue(
      of(recusaCom(SEM_CAMPO, DO_TAMANHO, DE_CAMINHO_INDEXADO)),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toEqual(recusaSemNovaTentativa('Dados inválidos'));
  });

  it('ao iniciar, a falha do servidor (500) com causas mostra só a mensagem do problema', async () => {
    api.iniciarEnvioDeDocumento.mockReturnValue(
      of(
        errorResult(
          mockProblemDetails({
            status: 500,
            title: 'Falha ao iniciar o envio',
            code: 'uniplus.teste',
            errors: [DA_EXIGENCIA],
          }),
        ),
      ),
    );

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toMatchObject({ ok: false, mensagem: 'Falha ao iniciar o envio' });
  });

  it('armazenamento que recusa o conteúdo não oferece nova tentativa', async () => {
    upload.enviar.mockReturnValueOnce(throwError(() => ({ status: 413 })));

    const desfecho = await envio().enviar(ALVO, laudo, andamento);

    expect(desfecho).toMatchObject({ ok: false, podeTentarDeNovo: false });
  });

  it('URL vencida no armazenamento: a nova tentativa pede outra URL', async () => {
    upload.enviar.mockReturnValueOnce(throwError(() => ({ status: 403 })));
    const envioDoProcesso = envio();

    const primeira = await envioDoProcesso.enviar(ALVO, laudo, andamento);
    await envioDoProcesso.enviar(ALVO, laudo, andamento);

    expect(primeira.ok).toBe(false);
    expect(api.iniciarEnvioDeDocumento).toHaveBeenCalledTimes(2);
  });
});
