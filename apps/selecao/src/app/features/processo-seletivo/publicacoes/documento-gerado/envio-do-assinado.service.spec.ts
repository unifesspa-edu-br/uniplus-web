import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  ArquivoAssinadoApi,
  DocumentoDoResultadoApi,
  StatusArquivoEnviadoCodigo,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnvioDoAssinado } from './envio-do-assinado.service';

const item = { processoSeletivoId: 'p', produtoId: 'produto' };
const headers = new HttpHeaders();
const ok = <T>(dados: T) => apiOk(dados, 200, headers);
const documento = (arquivos: object[] = []) =>
  ({ id: 'd', arquivos }) as unknown as DocumentoDoResultadoDto;
const assinado = (id: string, codigo = StatusArquivoEnviadoCodigo.EM_VERIFICACAO) => ({
  id,
  situacao: { codigo, rotulo: codigo },
  mensagem: null,
  motivoDaRecusa: null,
  criadoEm: '2027-01-01',
  confirmadoEm: null,
});

describe('EnvioDoAssinado', () => {
  const iniciar = vi.fn();
  const confirmar = vi.fn();
  const consultar = vi.fn();
  const transferir = vi.fn();
  let servico: EnvioDoAssinado;

  beforeEach(() => {
    vi.useFakeTimers();
    iniciar.mockReset().mockReturnValue(
      of(
        ok({
          id: 's',
          urlUpload: 'https://arquivos.exemplo/a',
          contentTypeExigido: 'application/pdf',
          expiraEm: '2099-01-01',
        }),
      ),
    );
    confirmar.mockReset().mockReturnValue(of(ok(assinado('s'))));
    consultar
      .mockReset()
      .mockReturnValue(of(ok(documento([{ id: 'a', assinado: assinado('s') }]))));
    transferir
      .mockReset()
      .mockReturnValue(of(new HttpResponse({ headers: new HttpHeaders({ ETag: '"etag"' }) })));
    TestBed.configureTestingModule({
      providers: [
        EnvioDoAssinado,
        { provide: ArquivoAssinadoApi, useValue: { iniciar, confirmar } },
        { provide: DocumentoDoResultadoApi, useValue: { consultar } },
        { provide: SignedUploadClient, useValue: { enviar: transferir } },
      ],
    });
    servico = TestBed.inject(EnvioDoAssinado);
    servico.abrir(item, documento([{ id: 'a', assinado: null, assinadoConfirmado: null }]));
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('envia ao armazenamento e confirma com o etag', async () => {
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    expect(iniciar).toHaveBeenCalledOnce();
    expect(transferir).toHaveBeenCalledOnce();
    expect(confirmar.mock.calls[0][2]).toBe('"etag"');
    expect(servico.documento()?.arquivos[0].assinado?.id).toBe('s');
  });

  it('mantém a chave do início sem resposta mesmo após envio de outra parte', async () => {
    const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
    iniciar.mockReturnValueOnce(of(apiFailure(problema, 503, headers)));
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    await servico.enviar('b', new File(['pdf'], 'b.pdf'));
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    expect(iniciar.mock.calls[0][1].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      iniciar.mock.calls[2][1].get(IDEMPOTENCY_KEY_TOKEN),
    );
  });

  it('permite descartar confirmação sem resposta quando outro envio foi registrado', async () => {
    const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
    confirmar.mockReturnValueOnce(of(apiFailure(problema, 503, headers)));
    consultar.mockReturnValue(of(ok(documento([{ id: 'a', assinado: assinado('outro') }]))));
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    expect(servico.estado().get('a')?.confirmacaoIndefinida).toBe(true);
    expect(servico.estado().get('a')?.outroEnvioRegistrado).toBe(true);
    servico.descartarTentativa('a');
    await servico.enviar('a', new File(['pdf'], 'novo.pdf'));
    expect(iniciar).toHaveBeenCalledTimes(2);
  });

  it('relê o documento ao receber atualização do componente pai', async () => {
    const atualizado = documento([{ id: 'a', assinado: assinado('novo') }]);
    consultar.mockReturnValue(of(ok(atualizado)));
    servico.atualizarDocumento(documento([{ id: 'a', assinado: null }]));
    await vi.advanceTimersByTimeAsync(0);
    expect(servico.documento()).toEqual(atualizado);
  });

  it('mantém a confirmação e a chave quando a releitura devolve o acesso', async () => {
    const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
    confirmar.mockReturnValueOnce(of(apiFailure(problema, 503, headers)));
    const acessivel = { ...documento([{ id: 'a', assinado: null }]), contaPodeAbrirArquivos: true };
    consultar.mockReturnValue(of(ok(acessivel)));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    const resposta = new Subject<ReturnType<typeof ok<DocumentoDoResultadoDto>>>();
    consultar.mockReturnValueOnce(resposta);
    servico.atualizarDocumento({ ...acessivel, contaPodeAbrirArquivos: false });
    expect(servico.documento()?.contaPodeAbrirArquivos).toBe(false);
    expect(servico.estado().get('a')?.confirmacaoIndefinida).toBe(true);
    resposta.next(ok(acessivel));
    await vi.advanceTimersByTimeAsync(0);
    await servico.retomar('a');
    expect(confirmar).toHaveBeenCalledTimes(2);
    expect(confirmar.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      confirmar.mock.calls[1][3].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(transferir).toHaveBeenCalledOnce();
  });

  it.each([403, 404, false] as const)(
    'descarta a tentativa quando a releitura nega acesso: %s',
    async (recusa) => {
      const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
      confirmar.mockReturnValueOnce(of(apiFailure(problema, 503, headers)));
      const acessivel = {
        ...documento([{ id: 'a', assinado: null }]),
        contaPodeAbrirArquivos: true,
      };
      consultar.mockReturnValue(of(ok(acessivel)));
      await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
      const resposta = new Subject<
        ReturnType<typeof ok<DocumentoDoResultadoDto>> | ReturnType<typeof apiFailure>
      >();
      consultar.mockReturnValueOnce(resposta);
      servico.atualizarDocumento({ ...acessivel, contaPodeAbrirArquivos: false });
      expect(servico.documento()?.contaPodeAbrirArquivos).toBe(false);
      expect(servico.estado().get('a')?.confirmacaoIndefinida).toBe(true);
      resposta.next(
        recusa === false
          ? ok({ ...acessivel, contaPodeAbrirArquivos: false })
          : apiFailure({ ...problema, status: recusa }, recusa, headers),
      );
      await vi.advanceTimersByTimeAsync(0);
      expect(servico.estado().size).toBe(0);
      await servico.retomar('a');
      expect(confirmar).toHaveBeenCalledOnce();
    },
  );

  it('continua tentando após falha da primeira releitura da confirmação aceita', async () => {
    const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
    consultar.mockReturnValue(of(apiFailure(problema, 503, headers)));
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    await vi.advanceTimersByTimeAsync(15000);
    expect(consultar).toHaveBeenCalledTimes(3);
    expect(servico.parouDeAcompanhar()).toBe(true);
  });

  it('relê enquanto o arquivo estiver em verificação', async () => {
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('mostra a recusa e conserva o confirmado anterior', async () => {
    const recusado = assinado('s', StatusArquivoEnviadoCodigo.RECUSADO);
    consultar.mockReturnValue(
      of(
        ok(
          documento([
            {
              id: 'a',
              assinado: recusado,
              assinadoConfirmado: { id: 'anterior', confirmadoEm: '2027-01-01' },
            },
          ]),
        ),
      ),
    );
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    expect(servico.documento()?.arquivos[0].assinado?.situacao.codigo).toBe(
      StatusArquivoEnviadoCodigo.RECUSADO,
    );
    expect(servico.documento()?.arquivos[0].assinadoConfirmado?.id).toBe('anterior');
  });

  it('descarta a resposta de outro processo ou documento', async () => {
    const resposta = new Subject<ReturnType<typeof ok<DocumentoDoResultadoDto>>>();
    consultar.mockReturnValue(resposta);
    const leitura = servico.reler();
    servico.abrir({ ...item, processoSeletivoId: 'outro' }, { ...documento(), id: 'outro' });
    resposta.next(ok(documento()));
    await leitura;
    expect(servico.documento()?.id).toBe('outro');
  });

  it('relê após confirmação sem resposta e repete a mesma chave', async () => {
    const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
    confirmar.mockReturnValueOnce(of(apiFailure(problema, 503, headers)));
    consultar.mockReturnValue(of(ok(documento([{ id: 'a', assinado: null }]))));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    await servico.retomar('a');
    expect(confirmar).toHaveBeenCalledTimes(2);
    expect(confirmar.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      confirmar.mock.calls[1][3].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(transferir).toHaveBeenCalledOnce();
  });

  it('mostra o envio substituto e não repete a confirmação anterior', async () => {
    consultar.mockReturnValue(of(ok(documento([{ id: 'a', assinado: assinado('novo') }]))));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    await servico.retomar('a');
    expect(servico.documento()?.arquivos[0].assinado?.id).toBe('novo');
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('acompanha o substituto em verificação sem conservar o estado do envio anterior', async () => {
    const emVerificacao = documento([{ id: 'a', assinado: assinado('novo') }]);
    const confirmado = documento([
      { id: 'a', assinado: assinado('novo', StatusArquivoEnviadoCodigo.CONFIRMADO) },
    ]);
    consultar.mockReturnValueOnce(of(ok(emVerificacao))).mockReturnValue(of(ok(confirmado)));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    expect(servico.estado().has('a')).toBe(false);
    expect(servico.documento()?.arquivos[0].assinado?.situacao.codigo).toBe(
      StatusArquivoEnviadoCodigo.EM_VERIFICACAO,
    );
    await vi.advanceTimersByTimeAsync(5000);
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(servico.estado().has('a')).toBe(false);
    expect(servico.documento()?.arquivos[0].assinado?.situacao.codigo).toBe(
      StatusArquivoEnviadoCodigo.CONFIRMADO,
    );
  });

  it('mostra o substituto confirmado sem conservar o estado do envio anterior', async () => {
    const confirmado = assinado('novo', StatusArquivoEnviadoCodigo.CONFIRMADO);
    consultar.mockReturnValue(of(ok(documento([{ id: 'a', assinado: confirmado }]))));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    expect(servico.estado().has('a')).toBe(false);
    expect(servico.documento()?.arquivos[0].assinado).toEqual(confirmado);
    await vi.advanceTimersByTimeAsync(5000);
    expect(consultar).toHaveBeenCalledOnce();
  });

  it('retira o documento quando a consulta é recusada', async () => {
    const problema = { type: '', title: 'Acesso recusado', status: 403, code: '', traceId: '' };
    consultar.mockReturnValue(of(apiFailure(problema, 403, headers)));
    await servico.reler();
    expect(servico.documento()).toBeNull();
    expect(servico.estado().size).toBe(0);
  });

  it('descarta o envio pendente ao abrir outro documento', async () => {
    const resposta = new Subject<
      ReturnType<
        typeof ok<{ id: string; urlUpload: string; contentTypeExigido: string; expiraEm: string }>
      >
    >();
    iniciar.mockReturnValue(resposta);
    const envio = servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    servico.abrir(item, { ...documento(), id: 'outro' });
    resposta.next(
      ok({
        id: 's',
        urlUpload: 'https://arquivos.exemplo/a',
        contentTypeExigido: 'application/pdf',
        expiraEm: '2099-01-01',
      }),
    );
    await envio;
    expect(transferir).not.toHaveBeenCalled();
    expect(servico.documento()?.id).toBe('outro');
  });

  it('conserva a recusa da parte anterior ao enviar outra', async () => {
    const problema = {
      type: 'https://exemplo.test/erros/recusa',
      title: 'Recusado',
      status: 400,
      code: 'recusa',
      traceId: '',
    };
    iniciar.mockReturnValueOnce(of(apiFailure(problema, 400, headers)));
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    await servico.enviar('b', new File(['pdf'], 'b.pdf'));
    expect(servico.estado().get('a')?.recusa).toEqual(problema);
    expect(servico.estado().get('a')?.fase).toBe('erro');
    expect(servico.estado().get('b')?.fase).toBe('verificando');
  });

  it('repete a confirmação incerta da parte anterior com a mesma chave depois de outro envio', async () => {
    const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
    confirmar.mockReturnValueOnce(of(apiFailure(problema, 503, headers)));
    consultar.mockReturnValue(
      of(
        ok(
          documento([
            { id: 'a', assinado: null },
            { id: 'b', assinado: null },
          ]),
        ),
      ),
    );
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    await servico.enviar('b', new File(['pdf'], 'b.pdf'));
    await servico.retomar('a');
    expect(confirmar.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      confirmar.mock.calls[2][3].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(confirmar.mock.calls[2][2]).toBe('"etag"');
    expect(transferir).toHaveBeenCalledTimes(2);
  });

  it('continua relendo a parte em verificação quando outra falha', async () => {
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    iniciar.mockReturnValueOnce(
      of(
        apiFailure({ type: '', title: 'Falha', status: 400, code: '', traceId: '' }, 400, headers),
      ),
    );
    await servico.enviar('b', new File(['pdf'], 'b.pdf'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(consultar).toHaveBeenCalledTimes(3);
    expect(servico.estado().get('b')?.fase).toBe('erro');
  });

  it('continua relendo a parte em verificação enquanto outra é enviada', async () => {
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    const resposta = new Subject<
      ReturnType<
        typeof ok<{ id: string; urlUpload: string; contentTypeExigido: string; expiraEm: string }>
      >
    >();
    iniciar.mockReturnValueOnce(resposta);
    const envio = servico.enviar('b', new File(['pdf'], 'b.pdf'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(consultar).toHaveBeenCalledTimes(2);
    resposta.next(
      ok({
        id: 'outro',
        urlUpload: 'https://arquivos.exemplo/b',
        contentTypeExigido: 'application/pdf',
        expiraEm: '2099-01-01',
      }),
    );
    await envio;
  });

  it('não substitui o envio em transferência pela situação anterior da parte', async () => {
    const transferencia = new Subject<HttpResponse<unknown>>();
    transferir.mockReturnValueOnce(transferencia);
    consultar.mockReturnValue(of(ok(documento([{ id: 'a', assinado: assinado('anterior') }]))));
    const envio = servico.enviar('a', new File(['pdf'], 'a.pdf'));
    await vi.advanceTimersByTimeAsync(0);
    await servico.reler();
    transferencia.next(new HttpResponse({ headers: new HttpHeaders({ ETag: '"etag"' }) }));
    transferencia.complete();
    await envio;
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('descarta todos os envios quando a conta deixa de abrir arquivos', async () => {
    await servico.enviar('a', new File(['pdf'], 'a.pdf'));
    consultar.mockReturnValue(
      of(
        ok({ ...documento([{ id: 'a', assinado: assinado('s') }]), contaPodeAbrirArquivos: false }),
      ),
    );
    await servico.reler();
    await servico.enviar('b', new File(['pdf'], 'b.pdf'));
    expect(servico.estado().size).toBe(0);
    expect(iniciar).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(30000);
    expect(consultar).toHaveBeenCalledTimes(2);
  });
});
