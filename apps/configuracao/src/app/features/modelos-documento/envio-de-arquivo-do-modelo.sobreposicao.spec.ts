import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { ModelosDocumentoApi, type ArquivoDoModeloDto } from '@uniplus/shared-data/configuracao';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { ARQUIVO, falhaDeRede, ok } from './modelos-documento.testing';

const inicio = {
  id: 'a1',
  urlEnvio: 'https://exemplo.test/put',
  tipoDeMidia: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};
const arquivoA = new File(['A'], 'a.pdf', { type: 'application/pdf' });
const arquivoB = new File(['B'], 'b.pdf', { type: 'application/pdf' });
const semResposta = falhaDeRede();

describe('envios simultâneos de arquivos do modelo', () => {
  const api = { iniciarEnvio: vi.fn(), confirmarArquivo: vi.fn() };
  const armazenamento = { enviar: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ModelosDocumentoApi, useValue: api },
        { provide: SignedUploadClient, useValue: armazenamento },
      ],
    });
  });

  it('conserva o registro de B e a confirmação de A quando ambos falham', async () => {
    const respostaDoArmazenamento = new Subject<HttpResponse<unknown>>();
    api.iniciarEnvio.mockReturnValueOnce(of(ok(inicio))).mockReturnValueOnce(of(semResposta));
    armazenamento.enviar.mockReturnValue(respostaDoArmazenamento);
    api.confirmarArquivo.mockReturnValueOnce(of(semResposta)).mockReturnValue(of(ok(ARQUIVO)));
    const servico = TestBed.inject(EnvioDeArquivoDoModeloService);

    const envioA = servico.enviar('m1', arquivoA, () => undefined);
    await Promise.resolve();
    expect((await servico.enviar('m1', arquivoB, () => undefined)).ok).toBe(false);
    respostaDoArmazenamento.next(respostaComEtag('etag-a'));
    respostaDoArmazenamento.complete();
    expect((await envioA).ok).toBe(false);

    api.iniciarEnvio.mockReturnValue(of(semResposta));
    expect((await servico.enviar('m1', arquivoB, () => undefined)).ok).toBe(false);
    expect(api.iniciarEnvio.mock.calls.map((chamada) => chamada[0])).toEqual(['m1', 'm1', 'm1']);
    expect(chave(api.iniciarEnvio.mock.calls[1])).toBe(chave(api.iniciarEnvio.mock.calls[2]));
    expect(await servico.enviar('m1', arquivoA, () => undefined)).toEqual({
      ok: true,
      arquivo: ARQUIVO,
    });
    expect(api.confirmarArquivo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
      ['m1', inicio.id, 'etag-a'],
      ['m1', inicio.id, 'etag-a'],
    ]);
    expect(chave(api.confirmarArquivo.mock.calls[0])).toBe(
      chave(api.confirmarArquivo.mock.calls[1]),
    );
  });

  it('mantém a pendência de B quando A termina com sucesso', async () => {
    const respostaDoArmazenamento = new Subject<HttpResponse<unknown>>();
    api.iniciarEnvio.mockReturnValueOnce(of(ok(inicio))).mockReturnValue(of(semResposta));
    armazenamento.enviar.mockReturnValue(respostaDoArmazenamento);
    api.confirmarArquivo.mockReturnValue(of(ok(ARQUIVO)));
    const servico = TestBed.inject(EnvioDeArquivoDoModeloService);

    const envioA = servico.enviar('m1', arquivoA, () => undefined);
    await Promise.resolve();
    expect((await servico.enviar('m1', arquivoB, () => undefined)).ok).toBe(false);
    respostaDoArmazenamento.next(respostaComEtag('etag-a'));
    respostaDoArmazenamento.complete();
    expect(await envioA).toEqual({ ok: true, arquivo: ARQUIVO });
    expect((await servico.enviar('m1', arquivoB, () => undefined)).ok).toBe(false);

    expect(api.iniciarEnvio.mock.calls.map((chamada) => chamada[0])).toEqual(['m1', 'm1', 'm1']);
    expect(chave(api.iniciarEnvio.mock.calls[1])).toBe(chave(api.iniciarEnvio.mock.calls[2]));
    expect(api.confirmarArquivo).toHaveBeenCalledTimes(1);
  });

  it('separa as pendências do mesmo arquivo enviado a dois modelos', async () => {
    const respostaA = new Subject<ReturnType<typeof ok<typeof inicio>>>();
    api.iniciarEnvio.mockReturnValueOnce(respostaA).mockReturnValue(of(semResposta));
    armazenamento.enviar.mockReturnValue(of(respostaComEtag('etag-a')));
    api.confirmarArquivo.mockReturnValue(of(semResposta));
    const servico = TestBed.inject(EnvioDeArquivoDoModeloService);

    const envioA = servico.enviar('m1', arquivoA, () => undefined);
    expect((await servico.enviar('m2', arquivoA, () => undefined)).ok).toBe(false);
    respostaA.next(ok(inicio));
    respostaA.complete();
    expect((await envioA).ok).toBe(false);
    expect((await servico.enviar('m2', arquivoA, () => undefined)).ok).toBe(false);

    expect(api.iniciarEnvio.mock.calls.map((chamada) => chamada[0])).toEqual(['m1', 'm2', 'm2']);
    expect(chave(api.iniciarEnvio.mock.calls[0])).not.toBe(chave(api.iniciarEnvio.mock.calls[1]));
    expect(chave(api.iniciarEnvio.mock.calls[1])).toBe(chave(api.iniciarEnvio.mock.calls[2]));
    expect((await servico.enviar('m1', arquivoA, () => undefined)).ok).toBe(false);
    expect(api.confirmarArquivo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
      ['m1', inicio.id, 'etag-a'],
      ['m1', inicio.id, 'etag-a'],
    ]);
    expect(chave(api.confirmarArquivo.mock.calls[0])).toBe(
      chave(api.confirmarArquivo.mock.calls[1]),
    );
  });

  it('não apaga a pendência de B quando A confirma com sucesso durante o envio de B', async () => {
    const confirmacaoA = new Subject<ApiResult<ArquivoDoModeloDto>>();
    const confirmacaoB = new Subject<ApiResult<ArquivoDoModeloDto>>();
    api.iniciarEnvio.mockReturnValue(of(ok(inicio)));
    armazenamento.enviar
      .mockReturnValueOnce(of(respostaComEtag('etag-a')))
      .mockReturnValueOnce(of(respostaComEtag('etag-b')))
      .mockReturnValue(of(respostaComEtag('etag-b')));
    api.confirmarArquivo.mockReturnValueOnce(confirmacaoA).mockReturnValueOnce(confirmacaoB);
    const servico = TestBed.inject(EnvioDeArquivoDoModeloService);

    const envioA = servico.enviar('m1', arquivoA, () => undefined);
    const envioB = servico.enviar('m1', arquivoB, () => undefined);
    await vi.waitFor(() => expect(api.confirmarArquivo).toHaveBeenCalledTimes(2));
    confirmacaoA.next(ok(ARQUIVO));
    confirmacaoA.complete();
    confirmacaoB.next(semResposta);
    confirmacaoB.complete();
    expect((await envioA).ok).toBe(true);
    expect((await envioB).ok).toBe(false);

    api.confirmarArquivo.mockReturnValue(of(ok(ARQUIVO)));
    expect(await servico.enviar('m1', arquivoB, () => undefined)).toEqual({
      ok: true,
      arquivo: ARQUIVO,
    });
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(api.confirmarArquivo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
      ['m1', inicio.id, 'etag-a'],
      ['m1', inicio.id, 'etag-b'],
      ['m1', inicio.id, 'etag-b'],
    ]);
    expect(chave(api.confirmarArquivo.mock.calls[1])).toBe(
      chave(api.confirmarArquivo.mock.calls[2]),
    );
  });
});

function respostaComEtag(etag: string): HttpResponse<unknown> {
  return new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: etag }) });
}

function chave(
  chamada: { get(token: typeof IDEMPOTENCY_KEY_TOKEN): string | null }[],
): string | null {
  return chamada.at(-1)?.get(IDEMPOTENCY_KEY_TOKEN) ?? null;
}
