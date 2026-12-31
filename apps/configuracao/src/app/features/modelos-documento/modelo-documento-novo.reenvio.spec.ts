import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { type ApiResult, SignedUploadClient } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ModelosDocumentoApi,
  type InicioDoEnvioDeArquivoDto,
} from '@uniplus/shared-data/configuracao';
import { ModeloDocumentoNovoPage } from './modelo-documento-novo.page';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import {
  ARQUIVO,
  MODELO_COM_ARQUIVO,
  acompanharTipos,
  botao,
  criarTipos,
  enviarFormulario,
  escolher,
  estabilizar,
  falhaDeRede,
  montar,
  ok,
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
const inicio = {
  id: 'a1',
  urlEnvio: 'https://exemplo.test/put',
  tipoDeMidia: 'application/pdf',
  expiraEm: '2999-01-01T00:00:00Z',
};

beforeEach(() => {
  vi.resetAllMocks();
  api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
  api.listar.mockReturnValue(of(ok([])));
  api.criar.mockReturnValue(of(ok('modelo-1')));
  armazenamento.enviar.mockReturnValue(
    of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: 'etag-a' }) })),
  );
  api.confirmarArquivo.mockReturnValue(of(ok(ARQUIVO)));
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
        { provide: NotificationService, useValue: { errorFromProblem: vi.fn() } },
        { provide: SignedUploadClient, useValue: armazenamento },
        { provide: TiposParaModelosService, useFactory: () => acompanharTipos(criarTipos()) },
      ],
    },
  });
});

describe('reenvio de arquivo no cadastro de modelo', () => {
  it('dois cliques seguidos em Enviar arquivo fazem um só registro', async () => {
    const respostaDoRegistro = new Subject<ApiResult<InicioDoEnvioDeArquivoDto>>();
    api.iniciarEnvio.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(respostaDoRegistro);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'modelo.docx'), 'Adicionar arquivo');
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(botao(fixture, 'Enviar arquivo DOCX').disabled).toBe(false);

    botao(fixture, 'Enviar arquivo DOCX').click();
    fixture.detectChanges();
    botao(fixture, 'Enviar arquivo DOCX').click();
    fixture.detectChanges();
    await estabilizar(fixture);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);

    respostaDoRegistro.next(ok(inicio));
    respostaDoRegistro.complete();
    await estabilizar(fixture);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(api.confirmarArquivo).toHaveBeenCalledTimes(1);
  });
});

function preencher(fixture: Tela<ModeloDocumentoNovoPage>): void {
  const pagina = fixture.componentInstance as unknown as {
    form: { setValue: (v: { nome: string; descricao: string; tipoDeDocumentoId: string }) => void };
  };
  pagina.form.setValue({ nome: 'Modelo', descricao: '', tipoDeDocumentoId: 'tipo-1' });
  fixture.detectChanges();
}
