import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { ProblemI18nService, SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ModelosDocumentoApi } from '@uniplus/shared-data/configuracao';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import { ModelosDocumentoStore } from './modelos-documento.store';
import { EnvioDeArquivoDoModeloService } from './envio-de-arquivo-do-modelo.service';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import {
  ARQUIVO,
  MODELO_ATIVO,
  MODELO_COM_ARQUIVO,
  acompanharTipos,
  botao,
  criarTipos,
  digitar,
  enviarFormulario,
  escolher,
  estabilizar,
  falhaDeRede,
  montar,
  ok,
  type Tela,
} from './modelos-documento.testing';
import { AVISO_DO_ENVIO_PENDENTE } from '../../shared/escrita/envio-pendente';

const api = {
  obter: vi.fn(),
  listar: vi.fn(),
  atualizar: vi.fn(),
  ativar: vi.fn(),
  inativar: vi.fn(),
  iniciarEnvio: vi.fn(),
  confirmarArquivo: vi.fn(),
};
const armazenamento = { enviar: vi.fn() };
const semResposta = new ProblemI18nService().semResposta().title;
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
  armazenamento.enviar.mockReturnValue(
    of(new HttpResponse({ status: 200, headers: new HttpHeaders({ ETag: 'etag-a' }) })),
  );
  api.confirmarArquivo.mockReturnValue(of(ok(ARQUIVO)));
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
        { provide: NotificationService, useValue: { errorFromProblem: vi.fn() } },
        { provide: SignedUploadClient, useValue: armazenamento },
        { provide: TiposParaModelosService, useFactory: () => acompanharTipos(criarTipos()) },
      ],
    },
  });
});

describe('reenvio no detalhe do modelo de documento', () => {
  it('trava os dados e repete o salvamento sem resposta com a mesma chave', async () => {
    api.atualizar.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(undefined)));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    digitar(fixture, '#nome-modelo', 'Nome editado');
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    expect(fixture.nativeElement.textContent).toContain(AVISO_DO_ENVIO_PENDENTE);
    expect(campo(fixture, '#nome-modelo').disabled).toBe(true);
    expect(campo(fixture, '[role="combobox"]').disabled).toBe(true);
    expect(botao(fixture, 'Salvar alterações').disabled).toBe(false);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(api.atualizar).toHaveBeenCalledTimes(2);
    expect(chave(api.atualizar, 0)).toBe(chave(api.atualizar, 1));
    expect(api.atualizar.mock.calls[0][1]).toMatchObject({ nome: 'Nome editado' });
    expect(api.atualizar.mock.calls[1][1]).toEqual(api.atualizar.mock.calls[0][1]);
    expect(campo(fixture, '#nome-modelo').disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Alterações salvas.');
  });

  it('repete a ativação sem resposta pelo diálogo com a mesma chave', async () => {
    api.ativar.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(undefined)));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    expect(api.ativar).toHaveBeenCalledTimes(2);
    expect(chave(api.ativar, 0)).toBe(chave(api.ativar, 1));
    expect(fixture.nativeElement.textContent).toContain('Modelo ativado');
  });

  it('repete a inativação sem resposta pelo diálogo com a mesma chave', async () => {
    api.obter.mockReturnValue(of(ok(MODELO_ATIVO)));
    api.inativar.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(undefined)));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    botao(fixture, 'Inativar modelo').click();
    confirmarDialogo(fixture, 'Inativar modelo');
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    botao(fixture, 'Inativar modelo').click();
    confirmarDialogo(fixture, 'Inativar modelo');
    await estabilizar(fixture);
    expect(api.inativar).toHaveBeenCalledTimes(2);
    expect(chave(api.inativar, 0)).toBe(chave(api.inativar, 1));
    expect(fixture.nativeElement.textContent).toContain('Modelo inativado.');
  });

  it('repete o envio do arquivo sem resposta no registro com a mesma chave', async () => {
    api.iniciarEnvio.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(inicio)));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    escolher(fixture, new File(['x'], 'novo.docx'), 'Acrescentar arquivo');
    botao(fixture, 'Enviar arquivo').click();
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    botao(fixture, 'Enviar arquivo').click();
    await estabilizar(fixture);
    expect(api.iniciarEnvio).toHaveBeenCalledTimes(2);
    expect(chave(api.iniciarEnvio, 0)).toBe(chave(api.iniciarEnvio, 1));
    expect(api.iniciarEnvio.mock.calls[1][1]).toEqual(api.iniciarEnvio.mock.calls[0][1]);
    expect(fixture.nativeElement.textContent).toContain('Arquivo enviado para verificação.');
  });

  it('ativa com chave nova depois que inativar teve sucesso após ativação sem resposta', async () => {
    api.ativar.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(undefined)));
    api.inativar.mockReturnValue(of(ok(undefined)));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    api.obter.mockReturnValue(of(ok(MODELO_ATIVO)));
    await loja(fixture).reconsultar(MODELO_COM_ARQUIVO.id);
    await estabilizar(fixture);
    api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
    botao(fixture, 'Inativar modelo').click();
    confirmarDialogo(fixture, 'Inativar modelo');
    await estabilizar(fixture);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    expect(api.ativar).toHaveBeenCalledTimes(2);
    expect(chave(api.ativar, 0)).not.toBe(chave(api.ativar, 1));
  });

  it('inativa com chave nova depois que ativar teve sucesso após inativação sem resposta', async () => {
    api.obter.mockReturnValue(of(ok(MODELO_ATIVO)));
    api.inativar.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(undefined)));
    api.ativar.mockReturnValue(of(ok(undefined)));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    botao(fixture, 'Inativar modelo').click();
    confirmarDialogo(fixture, 'Inativar modelo');
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
    await loja(fixture).reconsultar(MODELO_COM_ARQUIVO.id);
    await estabilizar(fixture);
    api.obter.mockReturnValue(of(ok(MODELO_ATIVO)));
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    botao(fixture, 'Inativar modelo').click();
    confirmarDialogo(fixture, 'Inativar modelo');
    await estabilizar(fixture);
    expect(api.inativar).toHaveBeenCalledTimes(2);
    expect(chave(api.inativar, 0)).not.toBe(chave(api.inativar, 1));
  });

  it('ativa com chave nova depois que inativar também ficou sem resposta', async () => {
    api.ativar.mockReturnValueOnce(of(falhaDeRede())).mockReturnValue(of(ok(undefined)));
    api.inativar.mockReturnValue(of(falhaDeRede()));
    const fixture = await montar(ModeloDocumentoDetalhePage);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(semResposta);
    api.obter.mockReturnValue(of(ok(MODELO_ATIVO)));
    await loja(fixture).reconsultar(MODELO_COM_ARQUIVO.id);
    await estabilizar(fixture);
    botao(fixture, 'Inativar modelo').click();
    confirmarDialogo(fixture, 'Inativar modelo');
    await estabilizar(fixture);
    api.obter.mockReturnValue(of(ok(MODELO_COM_ARQUIVO)));
    await loja(fixture).reconsultar(MODELO_COM_ARQUIVO.id);
    await estabilizar(fixture);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    confirmarDialogo(fixture, 'Ativar modelo');
    await estabilizar(fixture);
    expect(api.ativar).toHaveBeenCalledTimes(2);
    expect(chave(api.ativar, 0)).not.toBe(chave(api.ativar, 1));
  });
});

function loja(fixture: Tela<ModeloDocumentoDetalhePage>): ModelosDocumentoStore {
  return (fixture.componentInstance as unknown as { store: ModelosDocumentoStore }).store;
}

function campo(fixture: Tela<ModeloDocumentoDetalhePage>, seletor: string): HTMLInputElement {
  return fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
}

function confirmarDialogo(fixture: Tela<ModeloDocumentoDetalhePage>, titulo: string): void {
  fixture.detectChanges();
  const dialogos = [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll('ui-confirm-dialog'),
  ];
  const dialogo = dialogos.find((item) => item.textContent?.includes(titulo));
  const confirmar = dialogo?.querySelector(
    '[data-testid="confirm-dialog-confirm"]',
  ) as HTMLButtonElement;
  confirmar.click();
  fixture.detectChanges();
}

function chave(metodo: typeof api.atualizar, indice: number): string {
  return metodo.mock.calls[indice].at(-1).get(IDEMPOTENCY_KEY_TOKEN);
}
