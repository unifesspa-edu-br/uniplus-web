import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiFailure, SignedUploadClient, type ApiResult } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ModelosDocumentoApi,
  type InicioDoEnvioDeArquivoDto,
} from '@uniplus/shared-data/configuracao';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeloDocumentoNovoPage } from './modelo-documento-novo.page';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import {
  ARQUIVO,
  MODELO_COM_ARQUIVO,
  acompanharTipos,
  criarTipos,
  enviarFormulario,
  escolher,
  estabilizar,
  montar,
  ok,
  problemaModelo,
  type Tela,
} from './modelos-documento.testing';

const api = {
  obter: vi.fn(),
  listar: vi.fn(),
  criar: vi.fn(),
  iniciarEnvio: vi.fn(),
  confirmarArquivo: vi.fn(),
};
const armazenamento = { enviar: vi.fn() };
const notificacoes = { errorFromProblem: vi.fn(), warning: vi.fn(), error: vi.fn() };
const inicio = {
  id: 'a1',
  urlEnvio: 'https://exemplo.test/put',
  tipoDeMidia: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};
const falhaDoServidor = () =>
  apiFailure(
    problemaModelo({ status: 503, code: 'uniplus.indisponivel', title: 'Servidor indisponível' }),
    503,
    new HttpHeaders(),
  );

beforeEach(() => {
  vi.resetAllMocks();
  api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
  api.listar.mockReturnValue(of(ok([])));
  api.criar.mockReturnValue(of(ok('modelo-1')));
  api.iniciarEnvio.mockReturnValue(of(ok(inicio)));
  api.confirmarArquivo.mockReturnValue(of(ok(ARQUIVO)));
  armazenamento.enviar.mockReturnValue(
    of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: 'etag-a' }) })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.overrideComponent(ModeloDocumentoNovoPage, {
    set: {
      providers: [
        ModelosDocumentoStore,
        EnvioDeArquivoDoModeloService,
        { provide: ModelosDocumentoApi, useValue: api },
        {
          provide: PermissoesService,
          useValue: { garantir: async () => undefined, temAlguma: () => true },
        },
        { provide: NotificationService, useValue: notificacoes },
        { provide: SignedUploadClient, useValue: armazenamento },
        { provide: TiposParaModelosService, useFactory: () => acompanharTipos(criarTipos()) },
      ],
    },
  });
});

function preencher(fixture: Tela<ModeloDocumentoNovoPage>): void {
  const pagina = fixture.componentInstance as unknown as {
    form: { setValue: (v: { nome: string; descricao: string; tipoDeDocumentoId: string }) => void };
  };
  pagina.form.setValue({ nome: 'Modelo', descricao: '', tipoDeDocumentoId: 'tipo-1' });
  fixture.detectChanges();
}

async function aguardar(): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver));
  await new Promise((resolver) => setTimeout(resolver));
}

function uploadsEmFila(): Subject<HttpResponse<unknown>>[] {
  const uploads: Subject<HttpResponse<unknown>>[] = [];
  armazenamento.enviar.mockImplementation(() => {
    const upload = new Subject<HttpResponse<unknown>>();
    uploads.push(upload);
    return upload;
  });
  return uploads;
}

const respostaComEtag = () =>
  new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: 'etag-a' }) });

function escolherDoisArquivos(fixture: Tela<ModeloDocumentoNovoPage>): void {
  escolher(fixture, new File(['x'], 'modelo.pdf'), 'Adicionar arquivo');
  escolher(fixture, new File(['x'], 'modelo.docx'), 'Adicionar arquivo');
}

describe('ModeloDocumentoNovoPage: sair durante o envio do arquivo', () => {
  it('o upload aceito depois da saída conclui, mas não navega nem avisa', async () => {
    const upload = new Subject<HttpResponse<unknown>>();
    armazenamento.enviar.mockReturnValue(upload);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'modelo.pdf'), 'Adicionar arquivo');
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(armazenamento.enviar).toHaveBeenCalledTimes(1);
    const leiturasAntes = api.obter.mock.calls.length;

    fixture.destroy();
    upload.next(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: 'etag-a' }) }));
    upload.complete();
    await aguardar();

    expect(api.confirmarArquivo).toHaveBeenCalledTimes(1);
    expect(api.obter).toHaveBeenCalledTimes(leiturasAntes);
    expect(api.listar).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(notificacoes.warning).not.toHaveBeenCalled();
  });

  it('a recusa do servidor depois da saída não avisa nem navega', async () => {
    const registro = new Subject<ApiResult<InicioDoEnvioDeArquivoDto>>();
    api.iniciarEnvio.mockReturnValue(registro);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'modelo.pdf'), 'Adicionar arquivo');
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(1);
    const leiturasAntes = api.obter.mock.calls.length;

    fixture.destroy();
    registro.next(falhaDoServidor());
    registro.complete();
    await aguardar();

    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(notificacoes.warning).not.toHaveBeenCalled();
    expect(api.obter).toHaveBeenCalledTimes(leiturasAntes);
    expect(api.listar).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('sem sair, o cadastro envia, confirma e navega ao modelo criado', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'modelo.pdf'), 'Adicionar arquivo');
    enviarFormulario(fixture);
    await estabilizar(fixture);
    await estabilizar(fixture);

    expect(api.confirmarArquivo).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith(['../', 'modelo-1'], expect.anything());
  });

  it('saída durante o primeiro envio não deixa o segundo arquivo por enviar', async () => {
    const uploads = uploadsEmFila();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolherDoisArquivos(fixture);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(armazenamento.enviar).toHaveBeenCalledTimes(1);
    const leiturasAntes = api.obter.mock.calls.length;

    fixture.destroy();
    uploads[0].next(respostaComEtag());
    uploads[0].complete();
    await vi.waitFor(() => expect(armazenamento.enviar).toHaveBeenCalledTimes(2));
    uploads[1].next(respostaComEtag());
    uploads[1].complete();
    await vi.waitFor(() => expect(api.confirmarArquivo).toHaveBeenCalledTimes(2));
    await aguardar();

    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(api.obter).toHaveBeenCalledTimes(leiturasAntes);
    expect(api.listar).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(notificacoes.warning).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('saída durante criar não deixa os arquivos por enviar', async () => {
    const criacao = new Subject<ApiResult<string | null>>();
    api.criar.mockReturnValue(criacao);
    const uploads = uploadsEmFila();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolherDoisArquivos(fixture);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(api.criar).toHaveBeenCalledTimes(1);

    fixture.destroy();
    criacao.next(ok('modelo-1'));
    criacao.complete();
    await vi.waitFor(() => expect(armazenamento.enviar).toHaveBeenCalledTimes(1));
    uploads[0].next(respostaComEtag());
    uploads[0].complete();
    await vi.waitFor(() => expect(armazenamento.enviar).toHaveBeenCalledTimes(2));
    uploads[1].next(respostaComEtag());
    uploads[1].complete();
    await vi.waitFor(() => expect(api.confirmarArquivo).toHaveBeenCalledTimes(2));
    await aguardar();

    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(api.obter).not.toHaveBeenCalled();
    expect(api.listar).not.toHaveBeenCalled();
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(notificacoes.warning).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });
});
