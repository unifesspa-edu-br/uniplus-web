import { SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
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
const PDF = new File(['%PDF'], 'portaria.pdf', { type: 'application/pdf' });

function pendente(situacao: SituacaoDoAnexoCodigo, versaoId = 'v1'): VersaoPendenteDto {
  return { versaoId, situacaoDoDocumento: situacaoDoAnexo(situacao) } as VersaoPendenteDto;
}

describe('DocumentoDaVersaoService', () => {
  const api = {
    confirmarDocumento: vi.fn(),
    novoDocumento: vi.fn(),
    reemitirEnvio: vi.fn(),
    lerDocumento: vi.fn(),
  };
  const armazenamento = { enviar: vi.fn() };
  const notificacoes = { success: vi.fn(), errorFromProblem: vi.fn() };
  const aoAndar = vi.fn();
  let servico: DocumentoDaVersaoService;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: VersoesDoPerfilApi, useValue: api },
        { provide: SignedUploadClient, useValue: armazenamento },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    servico = TestBed.inject(DocumentoDaVersaoService);
    armazenamento.enviar.mockReturnValue(
      of(new HttpResponse({ headers: new HttpHeaders({ ETag: '"abc"' }) })),
    );
    api.confirmarDocumento.mockReturnValue(of(ok({})));
  });

  it('leva o PDF ao armazenamento e confirma com o ETag recebido', async () => {
    const desfecho = await servico.enviar(ENVIO, PDF, aoAndar);

    expect(desfecho).toEqual({ ok: true });
    expect(armazenamento.enviar).toHaveBeenCalledWith(ENVIO.urlDeEnvio, PDF, 'application/pdf');
    expect(api.confirmarDocumento).toHaveBeenCalledWith('p1', 'v1', '"abc"');
    expect(aoAndar).toHaveBeenCalledWith('confirmando', 100);
  });

  it('não confirma o documento quando o armazenamento não devolve ETag', async () => {
    armazenamento.enviar.mockReturnValue(of(new HttpResponse({ status: 200 })));

    const desfecho = await servico.enviar(ENVIO, PDF, aoAndar);

    expect(desfecho).toEqual({
      ok: false,
      mensagem: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    });
    expect(api.confirmarDocumento).not.toHaveBeenCalled();
  });

  it('diz que a falha de rede no armazenamento é do envio e não confirma', async () => {
    armazenamento.enviar.mockReturnValue(throwError(() => new Error('rede')));

    const desfecho = await servico.enviar(ENVIO, PDF, aoAndar);

    expect(desfecho).toEqual({
      ok: false,
      mensagem: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    });
    expect(api.confirmarDocumento).not.toHaveBeenCalled();
  });

  it('devolve a recusa da confirmação junto ao envio', async () => {
    api.confirmarDocumento.mockReturnValue(
      of(recusa('uniplus.autorizacao.perfil.documento_invalido')),
    );

    const desfecho = await servico.enviar(ENVIO, PDF, aoAndar);

    expect(desfecho).toMatchObject({ ok: false, problema: { title: 'Recusado', status: 422 } });
    if (desfecho.ok) throw new Error('deveria recusar');
    expect(servico.textoDaFalha(desfecho)).toBe('Recusado');
  });

  it('só notifica a falha de servidor do envio quando quem chama traduz a recusa', async () => {
    api.confirmarDocumento.mockReturnValue(
      of(recusa('uniplus.internal.unexpected', 503, 'Indisponível')),
    );

    const desfecho = await servico.enviar(ENVIO, PDF, aoAndar);

    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    if (desfecho.ok) throw new Error('deveria recusar');
    expect(servico.textoDaFalha(desfecho)).toBe('Indisponível');
    expect(notificacoes.errorFromProblem).toHaveBeenCalledWith(
      expect.objectContaining({ status: 503 }),
      { title: 'Indisponível' },
    );
  });

  it('reemite o envio do documento que aguarda o arquivo', async () => {
    api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));

    const desfecho = await servico.reenviar(
      'p1',
      pendente(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
      PDF,
      aoAndar,
    );

    expect(desfecho).toEqual({ ok: true });
    expect(api.reemitirEnvio).toHaveBeenCalledWith('p1', 'v1', expect.anything());
    expect(api.novoDocumento).not.toHaveBeenCalled();
  });

  it('pede outro documento, com o tamanho do arquivo, quando a verificação recusou o anterior', async () => {
    api.novoDocumento.mockReturnValue(of(ok(ENVIO)));

    await servico.reenviar('p1', pendente(SituacaoDoAnexoCodigo.RECUSADO), PDF, aoAndar);

    expect(api.novoDocumento).toHaveBeenCalledWith('p1', 'v1', PDF.size, expect.anything());
  });

  it('não envia nada quando o documento da versão não aguarda arquivo', async () => {
    const desfecho = await servico.reenviar(
      'p1',
      pendente(SituacaoDoAnexoCodigo.VERIFICADO),
      PDF,
      aoAndar,
    );

    expect(desfecho).toEqual({ ok: false, mensagem: 'A versão não aguarda um documento.' });
    expect(armazenamento.enviar).not.toHaveBeenCalled();
  });

  it('abre o documento verificado numa aba nova e a deixa à vista', async () => {
    const aba = { location: { href: '' }, opener: {} as unknown, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    api.lerDocumento.mockReturnValue(
      of(ok({ url: 'https://armazenamento.test/doc', expiraEm: AMANHA })),
    );

    const desfecho = await servico.abrir('p1', 'v1', () => true);

    expect(desfecho).toBe('aberta');
    expect(aba.location.href).toBe('https://armazenamento.test/doc');
  });

  it('diz que o navegador bloqueou a aba sem pedir a URL do documento', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);

    expect(await servico.abrir('p1', 'v1', () => true)).toBe('bloqueada');
    expect(api.lerDocumento).not.toHaveBeenCalled();
  });

  it('devolve o texto da recusa da leitura do documento', async () => {
    const aba = { close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    api.lerDocumento.mockReturnValue(
      of(recusa('uniplus.autorizacao.perfil.documento_nao_verificado')),
    );

    const desfecho = await servico.abrir('p1', 'v1', () => true);

    expect(desfecho).toEqual({
      recusa: 'Recusado',
    });
    expect(aba.close).toHaveBeenCalled();
  });

  describe('repetição depois de resposta sem desfecho', () => {
    it.each([
      ['falha de rede', semRespostaDeRede()],
      ['falha do servidor', semRespostaDoServidor()],
    ])(
      'registro sem resposta (%s) repete a mesma identificação ao tentar de novo',
      async (_, semResposta) => {
        api.reemitirEnvio.mockReturnValueOnce(of(semResposta));
        api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));

        expect((await reenvioDaVersao()).ok).toBe(false);
        expect(await reenvioDaVersao()).toEqual({ ok: true });

        expect(api.reemitirEnvio).toHaveBeenCalledTimes(2);
        expect(api.reemitirEnvio.mock.calls.map((chamada) => chamada.slice(0, 2))).toEqual([
          ['p1', 'v1'],
          ['p1', 'v1'],
        ]);
        expect(chaveDoRegistro(0)).toBe(chaveDoRegistro(1));
        expect(api.confirmarDocumento).toHaveBeenCalledTimes(1);
      },
    );

    it('registro do documento recusado sem resposta repete a mesma identificação', async () => {
      api.novoDocumento.mockReturnValueOnce(of(semRespostaDeRede()));
      api.novoDocumento.mockReturnValue(of(ok(ENVIO)));
      const recusado = () => pendente(SituacaoDoAnexoCodigo.RECUSADO);

      expect((await reenvioDaVersao(PDF, recusado())).ok).toBe(false);
      expect(await reenvioDaVersao(PDF, recusado())).toEqual({ ok: true });

      expect(api.novoDocumento).toHaveBeenCalledTimes(2);
      expect(api.novoDocumento.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
        ['p1', 'v1', PDF.size],
        ['p1', 'v1', PDF.size],
      ]);
      expect(chaveDoNovoDocumento(0)).toBe(chaveDoNovoDocumento(1));
    });

    it('recusa 4xx do registro faz a tentativa seguinte usar chave nova', async () => {
      api.reemitirEnvio.mockReturnValueOnce(
        of(recusa('uniplus.autorizacao.perfil.documento_invalido')),
      );
      api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));

      expect((await reenvioDaVersao()).ok).toBe(false);
      expect(await reenvioDaVersao()).toEqual({ ok: true });

      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
    });

    it('depois do sucesso, a tentativa seguinte é um pedido novo com chave nova', async () => {
      api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));

      expect(await reenvioDaVersao()).toEqual({ ok: true });
      expect(await reenvioDaVersao()).toEqual({ ok: true });

      expect(api.reemitirEnvio).toHaveBeenCalledTimes(2);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
    });

    it('outro arquivo da mesma versão usa identificação nova, sem aproveitar a pendência', async () => {
      const outro = new File(['%PDF-2'], 'certificado.pdf', { type: 'application/pdf' });
      api.reemitirEnvio.mockReturnValueOnce(of(semRespostaDeRede()));
      api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));

      expect((await reenvioDaVersao()).ok).toBe(false);
      expect(await reenvioDaVersao(outro)).toEqual({ ok: true });

      expect(api.reemitirEnvio).toHaveBeenCalledTimes(2);
      expect(armazenamento.enviar).toHaveBeenCalledTimes(1);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
    });

    it('outra versão com o mesmo arquivo usa identificação nova', async () => {
      api.reemitirEnvio.mockReturnValueOnce(of(semRespostaDeRede()));
      api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));

      expect((await reenvioDaVersao()).ok).toBe(false);
      expect(
        await reenvioDaVersao(PDF, pendente(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO, 'v2')),
      ).toEqual({ ok: true });

      expect(api.reemitirEnvio.mock.calls.map((chamada) => chamada[1])).toEqual(['v1', 'v2']);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
    });

    it('falha no armazenamento com registro respondido recomeça com registro novo', async () => {
      api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));
      armazenamento.enviar.mockReturnValueOnce(throwError(() => ({ status: 0 })));

      expect((await reenvioDaVersao()).ok).toBe(false);
      expect(await reenvioDaVersao()).toEqual({ ok: true });

      expect(api.reemitirEnvio).toHaveBeenCalledTimes(2);
      expect(chaveDoRegistro(0)).not.toBe(chaveDoRegistro(1));
      expect(api.confirmarDocumento).toHaveBeenCalledTimes(1);
    });

    it('registro sem resposta, repetição com sucesso e confirmação sem resposta recomeçam com registro novo', async () => {
      api.reemitirEnvio.mockReturnValueOnce(of(semRespostaDeRede()));
      api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));
      api.confirmarDocumento.mockReturnValueOnce(of(semRespostaDeRede()));

      expect((await reenvioDaVersao()).ok).toBe(false);
      expect((await reenvioDaVersao()).ok).toBe(false);
      expect(await reenvioDaVersao()).toEqual({ ok: true });

      expect(api.reemitirEnvio).toHaveBeenCalledTimes(3);
      expect(chaveDoRegistro(0)).toBe(chaveDoRegistro(1));
      expect(chaveDoRegistro(2)).not.toBe(chaveDoRegistro(1));
      expect(armazenamento.enviar).toHaveBeenCalledTimes(2);
      expect(api.confirmarDocumento.mock.calls.map((chamada) => chamada.slice(0, 3))).toEqual([
        ['p1', 'v1', '"abc"'],
        ['p1', 'v1', '"abc"'],
      ]);
    });
  });

  function semRespostaDeRede() {
    return recusa('uniplus.client.network_error', 0);
  }

  function semRespostaDoServidor() {
    return recusa('uniplus.indisponivel', 503);
  }

  function reenvioDaVersao(
    arquivoDoEnvio: File = PDF,
    versaoPendente: VersaoPendenteDto = pendente(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
  ): Promise<DesfechoDoDocumento> {
    return servico.reenviar('p1', versaoPendente, arquivoDoEnvio, aoAndar);
  }

  function chaveDoRegistro(indice: number): string {
    return api.reemitirEnvio.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
  }

  function chaveDoNovoDocumento(indice: number): string {
    return api.novoDocumento.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
  }
});
