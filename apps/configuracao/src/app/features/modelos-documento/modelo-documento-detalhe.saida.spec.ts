import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiFailure, SignedUploadClient } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ModelosDocumentoApi } from '@uniplus/shared-data/configuracao';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import {
  MODELO_COM_ARQUIVO,
  acompanharTipos,
  botao,
  criarTipos,
  escolher,
  estabilizar,
  montar,
  ok,
  problemaModelo,
} from './modelos-documento.testing';

const api = {
  obter: vi.fn(),
  listar: vi.fn(),
  iniciarEnvio: vi.fn(),
  confirmarArquivo: vi.fn(),
  atualizar: vi.fn(),
  ativar: vi.fn(),
  inativar: vi.fn(),
  retirarArquivo: vi.fn(),
  acessoAoArquivo: vi.fn(),
};
const notificacoes = { errorFromProblem: vi.fn() };
const servidorFalhou = () =>
  apiFailure(
    problemaModelo({ title: 'Servidor indisponível', status: 503 }),
    503,
    new HttpHeaders(),
  );

describe('ModeloDocumentoDetalhePage — falha do arquivo depois de sair da tela', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.overrideComponent(ModeloDocumentoDetalhePage, {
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
          { provide: SignedUploadClient, useValue: {} },
          { provide: TiposParaModelosService, useFactory: () => acompanharTipos(criarTipos()) },
        ],
      },
    });
  });

  it('a recusa do servidor no envio do arquivo não avisa depois que a tela fecha', async () => {
    const resposta = new Subject<unknown>();
    api.iniciarEnvio.mockReturnValue(resposta);
    const fixture = await montar(ModeloDocumentoDetalhePage);

    escolher(fixture, new File(['x'], 'novo.docx'), 'Acrescentar arquivo');
    botao(fixture, 'Enviar arquivo').click();
    await vi.waitFor(() => expect(api.iniciarEnvio).toHaveBeenCalledTimes(1));

    fixture.destroy();
    resposta.next(servidorFalhou());
    resposta.complete();
    await new Promise((resolver) => setTimeout(resolver));

    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
  });

  it('sem sair da tela, a falha de servidor do arquivo continua avisando como hoje', async () => {
    api.iniciarEnvio.mockReturnValue(of(servidorFalhou()));
    const fixture = await montar(ModeloDocumentoDetalhePage);

    escolher(fixture, new File(['x'], 'novo.docx'), 'Acrescentar arquivo');
    botao(fixture, 'Enviar arquivo').click();
    await estabilizar(fixture);

    expect(notificacoes.errorFromProblem).toHaveBeenCalledOnce();
    expect(notificacoes.errorFromProblem.mock.calls[0]?.[1]).toEqual({
      title: 'Servidor indisponível',
    });
    expect(fixture.nativeElement.textContent).toContain('Servidor indisponível');
  });
});
