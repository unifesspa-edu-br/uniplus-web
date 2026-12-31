import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { PedidosDeConcessaoApi } from '@uniplus/shared-data/autorizacao';
import { AnexoDoPedidoService } from './anexo-do-pedido.service';
import { SITUACAO_DO_ANEXO, ok, recusa } from './testes';

const registro = {
  id: 'anexo-a',
  situacao: SITUACAO_DO_ANEXO.AGUARDANDO_ENVIO,
  urlDeEnvio: 'https://armazenamento.exemplo.test/put',
  tipoDeMidia: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};

describe('envios simultâneos de anexos de pedidos', () => {
  const api = { iniciarAnexo: vi.fn(), confirmarAnexo: vi.fn() };
  const armazenamento = { enviar: vi.fn() };
  const arquivoA = new File(['A'], 'a.pdf', { type: 'application/pdf' });
  const arquivoB = new File(['B'], 'b.pdf', { type: 'application/pdf' });
  const semResposta = recusa('uniplus.client.network_error', 0);

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: PedidosDeConcessaoApi, useValue: api },
        { provide: SignedUploadClient, useValue: armazenamento },
      ],
    });
  });

  it('conserva o registro de B e a confirmação de A quando ambos falham', async () => {
    const respostaDoArmazenamento = new Subject<HttpResponse<unknown>>();
    api.iniciarAnexo.mockReturnValueOnce(of(ok(registro))).mockReturnValueOnce(of(semResposta));
    armazenamento.enviar.mockReturnValue(respostaDoArmazenamento);
    api.confirmarAnexo.mockReturnValueOnce(of(semResposta)).mockReturnValue(of(ok({})));
    const servico = TestBed.inject(AnexoDoPedidoService);

    const envioA = servico.anexar('a', arquivoA, () => undefined);
    await Promise.resolve();
    expect((await servico.anexar('b', arquivoB, () => undefined)).ok).toBe(false);
    respostaDoArmazenamento.next(respostaComEtag('etag-a'));
    respostaDoArmazenamento.complete();
    expect((await envioA).ok).toBe(false);

    api.iniciarAnexo.mockReturnValue(of(semResposta));
    expect((await servico.anexar('b', arquivoB, () => undefined)).ok).toBe(false);
    expect(api.iniciarAnexo.mock.calls.map((chamada) => chamada[0])).toEqual(['a', 'b', 'b']);
    expect(chave(api.iniciarAnexo.mock.calls[1])).toBe(chave(api.iniciarAnexo.mock.calls[2]));
    expect(await servico.anexar('a', arquivoA, () => undefined)).toEqual({ ok: true });
    expect(api.confirmarAnexo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
      ['a', 'anexo-a', 'etag-a'],
      ['a', 'anexo-a', 'etag-a'],
    ]);
    expect(chave(api.confirmarAnexo.mock.calls[0])).toBe(chave(api.confirmarAnexo.mock.calls[1]));
  });

  it('mantém a pendência de B quando A termina com sucesso', async () => {
    const respostaDoArmazenamento = new Subject<HttpResponse<unknown>>();
    api.iniciarAnexo.mockReturnValueOnce(of(ok(registro))).mockReturnValue(of(semResposta));
    armazenamento.enviar.mockReturnValue(respostaDoArmazenamento);
    api.confirmarAnexo.mockReturnValue(of(ok({})));
    const servico = TestBed.inject(AnexoDoPedidoService);

    const envioA = servico.anexar('a', arquivoA, () => undefined);
    await Promise.resolve();
    expect((await servico.anexar('b', arquivoB, () => undefined)).ok).toBe(false);
    respostaDoArmazenamento.next(respostaComEtag('etag-a'));
    respostaDoArmazenamento.complete();
    expect(await envioA).toEqual({ ok: true });
    expect((await servico.anexar('b', arquivoB, () => undefined)).ok).toBe(false);

    expect(api.iniciarAnexo.mock.calls.map((chamada) => chamada[0])).toEqual(['a', 'b', 'b']);
    expect(chave(api.iniciarAnexo.mock.calls[1])).toBe(chave(api.iniciarAnexo.mock.calls[2]));
    expect(api.confirmarAnexo).toHaveBeenCalledTimes(1);
  });

  it('separa as pendências do mesmo arquivo enviado a dois pedidos', async () => {
    const respostaA = new Subject<ReturnType<typeof ok<typeof registro>>>();
    api.iniciarAnexo.mockReturnValueOnce(respostaA).mockReturnValue(of(semResposta));
    armazenamento.enviar.mockReturnValue(of(respostaComEtag('etag-a')));
    api.confirmarAnexo.mockReturnValue(of(semResposta));
    const servico = TestBed.inject(AnexoDoPedidoService);

    const envioA = servico.anexar('a', arquivoA, () => undefined);
    expect((await servico.anexar('b', arquivoA, () => undefined)).ok).toBe(false);
    respostaA.next(ok(registro));
    respostaA.complete();
    expect((await envioA).ok).toBe(false);
    expect((await servico.anexar('b', arquivoA, () => undefined)).ok).toBe(false);

    expect(api.iniciarAnexo.mock.calls.map((chamada) => chamada[0])).toEqual(['a', 'b', 'b']);
    expect(chave(api.iniciarAnexo.mock.calls[0])).not.toBe(chave(api.iniciarAnexo.mock.calls[1]));
    expect(chave(api.iniciarAnexo.mock.calls[1])).toBe(chave(api.iniciarAnexo.mock.calls[2]));
    expect((await servico.anexar('a', arquivoA, () => undefined)).ok).toBe(false);
    expect(api.confirmarAnexo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
      ['a', 'anexo-a', 'etag-a'],
      ['a', 'anexo-a', 'etag-a'],
    ]);
    expect(chave(api.confirmarAnexo.mock.calls[0])).toBe(chave(api.confirmarAnexo.mock.calls[1]));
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
