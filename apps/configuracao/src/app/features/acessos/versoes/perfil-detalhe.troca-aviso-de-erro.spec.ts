import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  SituacaoDoAnexoCodigo,
  VersoesDoPerfilApi,
  type EnvioDoDocumentoDto,
} from '@uniplus/shared-data/autorizacao';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, recusa } from '../testes';
import { DocumentoDaVersaoService } from './documento-da-versao.service';
import { situacaoDoAnexo } from './enums-da-api.testing';
import {
  abrir,
  assentar,
  escolherArquivo,
  leitura,
  notificacoes,
  reiniciarDuplas,
} from './perfil-detalhe.testing';
import { PerfilDetalhePage } from './perfil-detalhe.page';
import { perfilDoDetalhe, versaoPendente } from './perfis.testing';

const AGUARDANDO = situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO);
const SERVIDOR_FALHOU = recusa('uniplus.indisponivel', 503, 'Servidor indisponível');
const ENVIO = {
  perfilId: 'p1',
  versaoId: 'v2',
  documentoId: 'd2',
  urlDeEnvio: 'https://armazenamento.test/envio',
  tipoDeMidia: 'application/pdf',
  expiraEm: new Date(Date.now() + 86_400_000).toISOString(),
} as EnvioDoDocumentoDto;

const api = {
  novoDocumento: vi.fn(),
  reemitirEnvio: vi.fn(),
  confirmarDocumento: vi.fn(),
  lerDocumento: vi.fn(),
};
const armazenamento = { enviar: vi.fn() };

const perfilA = () =>
  ok(perfilDoDetalhe({ versaoPendente: versaoPendente({ situacaoDoDocumento: AGUARDANDO }) }));
const perfilB = () =>
  ok(
    perfilDoDetalhe({
      id: 'p2',
      nome: 'Avaliador de recursos',
      versaoPendente: versaoPendente({ versaoId: 'v7', situacaoDoDocumento: AGUARDANDO }),
    }),
  );

type Pagina = { fixture: ComponentFixture<PerfilDetalhePage>; host: HTMLElement };

function prepararOEnvioReal(): void {
  reiniciarDuplas();
  api.confirmarDocumento.mockReturnValue(of(ok({})));
  armazenamento.enviar.mockReturnValue(
    of(new HttpResponse({ headers: new HttpHeaders({ ETag: '"abc"' }) })),
  );
  TestBed.overrideProvider(DocumentoDaVersaoService, {
    useFactory: () => new DocumentoDaVersaoService(),
  });
  TestBed.overrideProvider(VersoesDoPerfilApi, { useValue: api });
  TestBed.overrideProvider(SignedUploadClient, { useValue: armazenamento });
}

async function trocarParaB(pagina: Pagina): Promise<void> {
  leitura.mockReturnValue(of(perfilB()));
  pagina.fixture.componentRef.setInput('id', 'p2');
  await assentar(pagina.fixture);
  await assentar(pagina.fixture);
}

/** A pessoa sai pela lista e entra em B: a tela de A é destruída e outra é montada. */
async function sairPelaLista(pagina: Pagina): Promise<Pagina> {
  pagina.fixture.destroy();
  leitura.mockReturnValue(of(perfilB()));
  const fixture = TestBed.createComponent(PerfilDetalhePage);
  fixture.componentRef.setInput('id', 'p2');
  await assentar(fixture);
  await assentar(fixture);
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

async function responderEm(
  pagina: Pagina,
  resposta: Subject<unknown>,
  valor: unknown,
): Promise<void> {
  resposta.next(valor);
  resposta.complete();
  await assentar(pagina.fixture);
  await assentar(pagina.fixture);
}

const comErroNoRegistro = () => api.reemitirEnvio.mockReturnValue(of(SERVIDOR_FALHOU));
const comErroNaConfirmacao = () => {
  api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));
  api.confirmarDocumento.mockReturnValue(of(SERVIDOR_FALHOU));
};

describe('PerfilDetalhePage: erro do servidor no envio do documento ao trocar de perfil', () => {
  beforeEach(prepararOEnvioReal);

  it('erro no registro depois da troca direta não avisa nem aparece no perfil novo', async () => {
    const resposta = new Subject<unknown>();
    api.reemitirEnvio.mockReturnValue(resposta);
    const pagina = await abrir(perfilA());
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');

    await trocarParaB(pagina);
    await responderEm(pagina, resposta, SERVIDOR_FALHOU);

    expect(api.reemitirEnvio).toHaveBeenCalledTimes(1);
    expect(api.reemitirEnvio.mock.calls[0]?.slice(0, 2)).toEqual(['p1', 'v2']);
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(pagina.host.querySelector('[role="alert"]')?.textContent).not.toContain(
      'Servidor indisponível',
    );
    expect(pagina.host.textContent).not.toContain('Servidor indisponível');
  });

  it('erro no registro depois de sair pela lista não avisa no perfil novo', async () => {
    const resposta = new Subject<unknown>();
    api.reemitirEnvio.mockReturnValue(resposta);
    const paginaA = await abrir(perfilA());
    await escolherArquivo(paginaA.fixture, 'cfg-versao-pendente');
    const paginaB = await sairPelaLista(paginaA);

    await responderEm(paginaB, resposta, SERVIDOR_FALHOU);

    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(paginaB.host.textContent).not.toContain('Servidor indisponível');
  });

  it('erro na confirmação depois da troca não avisa, e o envio de A segue para A', async () => {
    const confirmacao = new Subject<unknown>();
    api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));
    api.confirmarDocumento.mockReturnValue(confirmacao);
    const pagina = await abrir(perfilA());
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');
    expect(api.confirmarDocumento).toHaveBeenCalledWith('p1', 'v2', '"abc"');

    await trocarParaB(pagina);
    await responderEm(pagina, confirmacao, SERVIDOR_FALHOU);

    expect(api.reemitirEnvio).toHaveBeenCalledTimes(1);
    expect(api.confirmarDocumento).toHaveBeenCalledTimes(1);
    expect(api.confirmarDocumento.mock.calls[0]?.slice(0, 2)).toEqual(['p1', 'v2']);
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(pagina.host.textContent).not.toContain('Servidor indisponível');
  });

  it.each([
    ['no registro', comErroNoRegistro],
    ['na confirmação', comErroNaConfirmacao],
  ])('sem troca, o erro de servidor %s continua sendo avisado como hoje', async (_, preparar) => {
    preparar();
    const pagina = await abrir(perfilA());

    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');

    expect(notificacoes.errorFromProblem).toHaveBeenCalledOnce();
    expect(notificacoes.errorFromProblem.mock.calls[0]?.[1]).toEqual({
      title: 'Servidor indisponível',
    });
    const campo = pagina.host.querySelector('cfg-versao-pendente ui-file-upload');
    expect(campo?.querySelector('[role="alert"]')?.textContent).toContain('Servidor indisponível');
  });
});
