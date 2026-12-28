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
const problema = { type: '', title: 'Falha', status: 503, code: '', traceId: '' };
const documento = (assinado: object | null = null) =>
  ({
    id: 'd',
    contaPodeAbrirArquivos: true,
    arquivos: [{ id: 'a', assinado }],
  }) as unknown as DocumentoDoResultadoDto;
const assinado = (id: string, codigo: StatusArquivoEnviadoCodigo) => ({
  id,
  situacao: { codigo, rotulo: codigo },
  mensagem: null,
});

describe('Releitura do assinado', () => {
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
          urlUpload: 'https://exemplo.test/a',
          contentTypeExigido: 'application/pdf',
          expiraEm: '2099-01-01',
        }),
      ),
    );
    confirmar.mockReset().mockReturnValue(of(apiFailure(problema, 503, headers)));
    consultar.mockReset().mockReturnValue(of(ok(documento())));
    transferir
      .mockReset()
      .mockReturnValue(of(new HttpResponse({ headers: new HttpHeaders({ ETag: 'etag' }) })));
    TestBed.configureTestingModule({
      providers: [
        EnvioDoAssinado,
        { provide: ArquivoAssinadoApi, useValue: { iniciar, confirmar } },
        { provide: DocumentoDoResultadoApi, useValue: { consultar } },
        { provide: SignedUploadClient, useValue: { enviar: transferir } },
      ],
    });
    servico = TestBed.inject(EnvioDoAssinado);
    servico.abrir(item, documento());
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  async function recusarLeitura(status: number): Promise<void> {
    consultar.mockReturnValueOnce(of(apiFailure({ ...problema, status }, status, headers)));
    await servico.reler();
  }

  it.each([403, 404])('recupera acesso após recusa %s pela atualização do pai', async (status) => {
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    await recusarLeitura(status);
    expect(servico.documento()).toBeNull();
    expect(servico.estado().size).toBe(0);
    const resposta = new Subject<ReturnType<typeof ok<DocumentoDoResultadoDto>>>();
    consultar.mockReturnValueOnce(resposta);
    servico.atualizarDocumento(documento());
    expect(servico.documento()).toBeNull();
    expect(servico.estado().size).toBe(0);
    resposta.next(ok(documento()));
    await vi.advanceTimersByTimeAsync(0);
    expect(servico.documento()?.contaPodeAbrirArquivos).toBe(true);
    await servico.enviar('a', new File(['pdf'], 'novo.pdf'));
    expect(iniciar).toHaveBeenCalledTimes(2);
  });

  it('consulta de novo após recusa e rejeita documento de outro item', async () => {
    await recusarLeitura(403);
    servico.atualizarDocumento({ ...documento(), id: 'outro' });
    expect(consultar).toHaveBeenCalledTimes(1);
    servico.consultarDeNovo();
    await vi.advanceTimersByTimeAsync(0);
    expect(consultar).toHaveBeenLastCalledWith(item, 'd');
    expect(servico.documento()?.id).toBe('d');
  });

  it.each([
    [StatusArquivoEnviadoCodigo.EM_VERIFICACAO, 'verificando'],
    [StatusArquivoEnviadoCodigo.CONFIRMADO, 'confirmado'],
    [StatusArquivoEnviadoCodigo.RECUSADO, 'erro'],
  ] as const)('aceita situação %s do mesmo envio', async (codigo, fase) => {
    consultar.mockReturnValue(of(ok(documento(assinado('s', codigo)))));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    expect(servico.estado().get('a')).toMatchObject({ fase, confirmacaoIndefinida: false });
    await servico.retomar('a');
    expect(confirmar).toHaveBeenCalledOnce();
    await servico.enviar('a', new File(['pdf'], 'novo.pdf'));
    expect(iniciar).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['s', StatusArquivoEnviadoCodigo.PENDENTE],
    ['outro', StatusArquivoEnviadoCodigo.CONFIRMADO],
  ] as const)('conserva confirmação e chave para %s com situação %s', async (id, codigo) => {
    consultar.mockReturnValue(of(ok(documento(assinado(id, codigo)))));
    await servico.enviar('a', new File(['pdf'], 'arquivo.pdf'));
    expect(servico.estado().get('a')?.confirmacaoIndefinida).toBe(true);
    await servico.enviar('a', new File(['pdf'], 'novo.pdf'));
    expect(iniciar).toHaveBeenCalledOnce();
    await servico.retomar('a');
    expect(confirmar).toHaveBeenCalledTimes(2);
    expect(confirmar.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      confirmar.mock.calls[1][3].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(transferir).toHaveBeenCalledOnce();
  });
});
