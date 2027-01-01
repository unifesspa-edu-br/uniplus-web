import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiFailure,
  SignedUploadClient,
  ENDERECO_DE_ENVIO_VENCIDO,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import {
  CODIGO_ESPERA_ESGOTADA,
  IDEMPOTENCY_KEY_TOKEN,
  IDEMPOTENCY_PROBLEM_CODES,
} from '@uniplus/shared-core/idempotency';
import { ModelosDocumentoApi } from '@uniplus/shared-data/configuracao';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { ARQUIVO, problemaModelo, falhaDeRede, ok } from './modelos-documento.testing';

const inicio = {
  id: 'a1',
  urlEnvio: 'https://exemplo.test',
  tipoDeMidia: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};
const arquivo = new File(['pdf'], 'modelo.pdf');
const api = { iniciarEnvio: vi.fn(), confirmarArquivo: vi.fn() };
const storage = { enviar: vi.fn() };

describe('envio de arquivo do modelo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ModelosDocumentoApi, useValue: api },
        { provide: SignedUploadClient, useValue: storage },
      ],
    });
    api.iniciarEnvio.mockReturnValue(of(ok(inicio)));
    storage.enviar.mockReturnValue(
      of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: 'etag-do-arquivo' }) })),
    );
    api.confirmarArquivo.mockReturnValue(of(ok(ARQUIVO)));
  });

  it('registra, envia e confirma com chaves de idempotência', async () => {
    const fases: string[] = [];
    const resultado = await TestBed.inject(EnvioDeArquivoDoModeloService).enviar(
      'm1',
      arquivo,
      (fase) => fases.push(fase),
    );
    expect(resultado).toEqual({ ok: true, arquivo: ARQUIVO });
    expect(api.iniciarEnvio.mock.calls[0][1]).toEqual({
      formato: 'PDF',
      nomeArquivo: 'modelo.pdf',
    });
    expect(api.iniciarEnvio.mock.calls[0][2].get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(api.confirmarArquivo.mock.calls[0][2]).toBe('etag-do-arquivo');
    expect(api.confirmarArquivo.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(fases).toEqual(['registrando', 'enviando', 'confirmando']);
  });

  it.each(['inicio', 'confirmacao'])(
    'devolve a recusa da API em %s sem traduzir',
    async (etapa) => {
      const problema = problemaModelo();
      const metodo = etapa === 'inicio' ? api.iniciarEnvio : api.confirmarArquivo;
      metodo.mockReturnValue(of(apiFailure(problema, 422, new HttpHeaders())));
      const resultado = await enviar();
      expect(resultado).toMatchObject({ ok: false, problema });
      if (etapa === 'inicio') expect(storage.enviar).not.toHaveBeenCalled();
    },
  );

  it('interrompe quando o endereço do armazenamento vence', async () => {
    storage.enviar.mockReturnValue(throwError(() => ({ status: 403 })));
    const resultado = await enviar();
    expect(resultado).toMatchObject({
      ok: false,
      mensagem: ENDERECO_DE_ENVIO_VENCIDO,
    });
    expect(api.confirmarArquivo).not.toHaveBeenCalled();
  });
  it('orienta após falha no envio ao armazenamento', async () => {
    storage.enviar.mockReturnValue(throwError(() => ({ status: 500 })));
    const resultado = await enviar();
    expect(resultado).toMatchObject({
      ok: false,
      mensagem: TestBed.inject(ProblemI18nService).semResposta().title,
    });
    expect(api.confirmarArquivo).not.toHaveBeenCalled();
  });

  it('não confirma quando o armazenamento não devolve ETag', async () => {
    storage.enviar.mockReturnValue(of(new HttpResponse({ status: 200 })));
    expect((await enviar()).ok).toBe(false);
    expect(api.confirmarArquivo).not.toHaveBeenCalled();
  });

  it.each([
    ['rede', falhaDeRede()],
    ['servidor', apiFailure(problemaModelo({ status: 500 }), 500, new HttpHeaders())],
    [
      'processamento',
      apiFailure(
        problemaModelo({ code: IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT, status: 409 }),
        409,
        new HttpHeaders(),
      ),
    ],
  ])('repete o registro sem desfecho (%s) com a mesma chave e o mesmo conteúdo', async (_c, r) => {
    api.iniciarEnvio.mockReturnValueOnce(of(r));
    await enviar();
    await enviar();
    expect(chave(api.iniciarEnvio, 0)).toBe(chave(api.iniciarEnvio, 1));
    expect(api.iniciarEnvio.mock.calls[1][1]).toEqual(api.iniciarEnvio.mock.calls[0][1]);
  });

  it.each([
    ['recusa', apiFailure(problemaModelo(), 422, new HttpHeaders())],
    [
      'espera esgotada',
      apiFailure(
        problemaModelo({ code: CODIGO_ESPERA_ESGOTADA, status: 503 }),
        503,
        new HttpHeaders(),
      ),
    ],
  ])('troca a chave do registro após %s definitiva', async (_caso, resposta) => {
    api.iniciarEnvio.mockReturnValueOnce(of(resposta));
    await enviar();
    await enviar();
    expect(chave(api.iniciarEnvio, 0)).not.toBe(chave(api.iniciarEnvio, 1));
  });

  it('pede outro registro com chave nova quando o armazenamento falha após o registro', async () => {
    storage.enviar.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    await enviar();
    expect((await enviar()).ok).toBe(true);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(chave(api.iniciarEnvio, 0)).not.toBe(chave(api.iniciarEnvio, 1));
  });

  it('repete somente a confirmação incerta com o mesmo id e chave', async () => {
    api.confirmarArquivo.mockReturnValueOnce(of(falhaDeRede()));
    await enviar();
    expect(await enviar()).toEqual({ ok: true, arquivo: ARQUIVO });
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(1);
    expect(storage.enviar).toHaveBeenCalledTimes(1);
    expect(api.confirmarArquivo).toHaveBeenCalledTimes(2);
    expect(api.confirmarArquivo.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
      ['m1', inicio.id, 'etag-do-arquivo'],
      ['m1', inicio.id, 'etag-do-arquivo'],
    ]);
    expect(chave(api.confirmarArquivo, 0)).toBe(chave(api.confirmarArquivo, 1));
  });

  it('começa de novo com outra chave após confirmação recusada', async () => {
    api.confirmarArquivo.mockReturnValueOnce(
      of(apiFailure(problemaModelo(), 422, new HttpHeaders())),
    );
    await enviar();
    await enviar();
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(storage.enviar).toHaveBeenCalledTimes(2);
    expect(api.confirmarArquivo).toHaveBeenCalledTimes(2);
    expect(chave(api.confirmarArquivo, 0)).not.toBe(chave(api.confirmarArquivo, 1));
  });

  it.each([
    ['nome', new File(['pdf'], 'outro.pdf', { lastModified: arquivo.lastModified })],
    ['tamanho', new File(['pdf maior'], arquivo.name, { lastModified: arquivo.lastModified })],
    ['data', new File(['pdf'], arquivo.name, { lastModified: arquivo.lastModified + 1 })],
    [
      'conteúdo, com os mesmos atributos',
      new File(['PDF'], arquivo.name, { lastModified: arquivo.lastModified }),
    ],
  ])('começa outro envio quando muda o %s do arquivo', async (_campo, outroArquivo) => {
    api.confirmarArquivo.mockReturnValueOnce(of(falhaDeRede()));
    await enviar();
    await TestBed.inject(EnvioDeArquivoDoModeloService).enviar('m1', outroArquivo, () => undefined);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(storage.enviar).toHaveBeenCalledTimes(2);
    expect(chave(api.confirmarArquivo, 0)).not.toBe(chave(api.confirmarArquivo, 1));
  });

  it('começa outro envio para outro modelo após confirmação incerta', async () => {
    api.confirmarArquivo.mockReturnValueOnce(of(falhaDeRede()));
    await enviar();
    await TestBed.inject(EnvioDeArquivoDoModeloService).enviar('m2', arquivo, () => undefined);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(storage.enviar).toHaveBeenCalledTimes(2);
    expect(chave(api.confirmarArquivo, 0)).not.toBe(chave(api.confirmarArquivo, 1));
  });

  it('devolve todas as causas de uma recusa acumulada', async () => {
    api.iniciarEnvio.mockReturnValue(
      of(
        apiFailure(
          problemaModelo({
            title: '',
            code: 'validacao',
            errors: [
              { code: 'formato', message: 'Formato inválido.' },
              { code: 'nome', message: 'Nome inválido.' },
            ],
          }),
          422,
          new HttpHeaders(),
        ),
      ),
    );
    const servico = TestBed.inject(EnvioDeArquivoDoModeloService);
    const resultado = await servico.enviar('m1', arquivo, () => undefined);
    expect(resultado.ok ? null : servico.textoDaFalha(resultado)).toBe(
      'Formato inválido. Nome inválido.',
    );
  });
});

function enviar() {
  return TestBed.inject(EnvioDeArquivoDoModeloService).enviar('m1', arquivo, () => undefined);
}

function chave(metodo: typeof api.iniciarEnvio, indice: number): string {
  return metodo.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
}
