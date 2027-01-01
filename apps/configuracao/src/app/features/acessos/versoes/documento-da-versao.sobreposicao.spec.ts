import { SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  VersoesDoPerfilApi,
  type EnvioDoDocumentoDto,
  type VersaoPendenteDto,
} from '@uniplus/shared-data/autorizacao';
import { ok, recusa } from '../testes';
import { DocumentoDaVersaoService, type DesfechoDoDocumento } from './documento-da-versao.service';
import { situacaoDoAnexo } from './enums-da-api.testing';

const AMANHA = new Date(Date.now() + 86_400_000).toISOString();
const ENVIO: EnvioDoDocumentoDto = {
  perfilId: 'p1',
  versaoId: 'v1',
  documentoId: 'd1',
  urlDeEnvio: 'https://armazenamento.test/envio',
  tipoDeMidia: 'application/pdf',
  expiraEm: AMANHA,
} as EnvioDoDocumentoDto;
const SEM_RESPOSTA = recusa('uniplus.client.network_error', 0);

function versao(versaoId: string): VersaoPendenteDto {
  return {
    versaoId,
    situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
  } as VersaoPendenteDto;
}

describe('envios simultâneos de documentos de versões', () => {
  const api = { confirmarDocumento: vi.fn(), novoDocumento: vi.fn(), reemitirEnvio: vi.fn() };
  const armazenamento = { enviar: vi.fn() };
  const arquivoA = new File(['A'], 'portaria-a.pdf', { type: 'application/pdf' });
  const arquivoB = new File(['B'], 'portaria-b.pdf', { type: 'application/pdf' });

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: VersoesDoPerfilApi, useValue: api },
        { provide: SignedUploadClient, useValue: armazenamento },
        { provide: NotificationService, useValue: { success: vi.fn(), errorFromProblem: vi.fn() } },
      ],
    });
  });

  it('separa as pendências do mesmo arquivo enviado a duas versões', async () => {
    api.reemitirEnvio.mockReturnValue(of(SEM_RESPOSTA));
    const servico = TestBed.inject(DocumentoDaVersaoService);

    expect((await enviar(servico, arquivoA, 'v1')).ok).toBe(false);
    expect((await enviar(servico, arquivoA, 'v2')).ok).toBe(false);
    expect((await enviar(servico, arquivoA, 'v1')).ok).toBe(false);
    expect((await enviar(servico, arquivoA, 'v2')).ok).toBe(false);

    expect(api.reemitirEnvio.mock.calls.map((chamada) => chamada[1])).toEqual([
      'v1',
      'v2',
      'v1',
      'v2',
    ]);
    expect(chave(api.reemitirEnvio.mock.calls[0])).not.toBe(chave(api.reemitirEnvio.mock.calls[1]));
    expect(chave(api.reemitirEnvio.mock.calls[0])).toBe(chave(api.reemitirEnvio.mock.calls[2]));
    expect(chave(api.reemitirEnvio.mock.calls[1])).toBe(chave(api.reemitirEnvio.mock.calls[3]));
  });

  it('conserva a pendência de B e o recomeço de A quando ambos falham', async () => {
    const respostaDoArmazenamento = new Subject<HttpResponse<unknown>>();
    api.reemitirEnvio.mockReturnValueOnce(of(ok(ENVIO))).mockReturnValueOnce(of(SEM_RESPOSTA));
    armazenamento.enviar.mockReturnValue(respostaDoArmazenamento);
    api.confirmarDocumento.mockReturnValue(of(SEM_RESPOSTA));
    const servico = TestBed.inject(DocumentoDaVersaoService);

    const envioA = enviar(servico, arquivoA, 'v1');
    await Promise.resolve();
    expect((await enviar(servico, arquivoB, 'v2')).ok).toBe(false);
    respostaDoArmazenamento.next(respostaComEtag('etag-a'));
    respostaDoArmazenamento.complete();
    expect((await envioA).ok).toBe(false);

    api.reemitirEnvio.mockReturnValue(of(SEM_RESPOSTA));
    expect((await enviar(servico, arquivoB, 'v2')).ok).toBe(false);
    expect(api.reemitirEnvio.mock.calls.map((chamada) => chamada[1])).toEqual(['v1', 'v2', 'v2']);
    expect(chave(api.reemitirEnvio.mock.calls[1])).toBe(chave(api.reemitirEnvio.mock.calls[2]));
    expect(chave(api.reemitirEnvio.mock.calls[0])).not.toBe(chave(api.reemitirEnvio.mock.calls[1]));

    api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));
    armazenamento.enviar.mockReturnValue(of(respostaComEtag('etag-a2')));
    api.confirmarDocumento.mockReturnValue(of(ok({})));
    expect(await enviar(servico, arquivoA, 'v1')).toEqual({ ok: true });
    expect(api.reemitirEnvio.mock.calls.map((chamada) => chamada[1])).toEqual([
      'v1',
      'v2',
      'v2',
      'v1',
    ]);
    expect(chave(api.reemitirEnvio.mock.calls[3])).not.toBe(chave(api.reemitirEnvio.mock.calls[0]));
    expect(api.confirmarDocumento).toHaveBeenCalledTimes(2);
  });
});

function enviar(
  servico: DocumentoDaVersaoService,
  arquivo: File,
  versaoId: string,
): Promise<DesfechoDoDocumento> {
  return servico.reenviar('p1', versao(versaoId), arquivo, () => undefined);
}

function respostaComEtag(etag: string): HttpResponse<unknown> {
  return new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: etag }) });
}

function chave(
  chamada: { get(token: typeof IDEMPOTENCY_KEY_TOKEN): string | null }[],
): string | null {
  return chamada.at(-1)?.get(IDEMPOTENCY_KEY_TOKEN) ?? null;
}
