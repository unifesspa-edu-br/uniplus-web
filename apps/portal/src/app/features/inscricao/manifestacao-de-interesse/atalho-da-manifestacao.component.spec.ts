import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, SituacaoSemChamadaComPrazoCodigo } from '@uniplus/shared-data/selecao';

import { AtalhoDaManifestacaoComponent } from './atalho-da-manifestacao.component';
import { PROCESSO_ID, chamada, manifestacao } from './manifestacao-de-interesse.page.testing';

const BASE = 'http://localhost:5000';
const ROTA = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/inscricao/manifestacao-de-interesse`;
const NAO_PREVISTA = {
  codigo: SituacaoSemChamadaComPrazoCodigo.NAO_PREVISTA,
  rotulo: 'Não prevista',
};
const SEM_PRAZO = {
  codigo: SituacaoSemChamadaComPrazoCodigo.SEM_PRAZO_DEFINIDO,
  rotulo: 'Sem prazo',
};

describe('atalho da manifestação de interesse na lista', () => {
  let fixture: ComponentFixture<AtalhoDaManifestacaoComponent>;
  let api: HttpTestingController;

  const tela = () => fixture.nativeElement as HTMLElement;
  const link = () => tela().querySelector('a');

  async function propagar(): Promise<void> {
    await new Promise((resolver) => setTimeout(resolver));
    TestBed.tick();
    fixture.detectChanges();
  }

  async function responder(corpo: object, status = 200): Promise<void> {
    const tipo =
      status >= 400
        ? 'application/problem+json'
        : 'application/vnd.uniplus.manifestacao-de-interesse-do-candidato.v1+json';
    const headers = { 'Content-Type': tipo };
    api.expectOne(ROTA).flush(corpo, { status, statusText: 'resposta', headers });
    await propagar();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    fixture = TestBed.createComponent(AtalhoDaManifestacaoComponent);
    fixture.componentRef.setInput('processoId', PROCESSO_ID);
    fixture.componentRef.setInput('nomeDoProcesso', 'Processo Seletivo Fictício');
    api = TestBed.inject(HttpTestingController);
    await propagar();
  });

  it.each([
    ['com prazo', manifestacao([chamada('ABERTO')])],
    ['sem prazo definido', manifestacao([], { situacaoSemChamada: SEM_PRAZO })],
  ])('no processo com a manifestação prevista, %s, leva à página dela', async (_caso, dados) => {
    await responder(dados);

    expect(link()?.getAttribute('href')).toBe(
      `/inscricao/${PROCESSO_ID}/manifestacao-de-interesse`,
    );
    expect(link()?.textContent).toContain('em Processo Seletivo Fictício');
  });

  it('no processo sem previsão não mostra nada', async () => {
    await responder(manifestacao([], { situacaoSemChamada: NAO_PREVISTA }));

    expect(link()).toBeNull();
    expect(tela().textContent?.trim()).toBe('');
  });

  it('marca a consulta de apoio para tratar a recusa na tela', async () => {
    const pedido = api.expectOne(ROTA);
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    pedido.flush(manifestacao([]));
    await propagar();
  });

  it('mostra o motivo da recusa sem oferecer nova tentativa', async () => {
    await responder(
      {
        type: 'about:blank',
        title: 'Recusa',
        status: 404,
        code: 'uniplus.selecao.manifestacao_de_interesse.prazo_nao_encontrado',
        detail: 'A chamada ainda não tem prazo.',
        traceId: 't',
      },
      404,
    );

    expect(link()).toBeNull();
    expect(tela().textContent).toContain('A chamada ainda não tem prazo.');
    expect(tela().textContent).toContain('Consulta da manifestação de interesse recusada');
    expect(tela().querySelector('button')).toBeNull();
  });

  it('com falha na consulta avisa e, na nova tentativa, mostra o link', async () => {
    await responder(
      {
        type: 'about:blank',
        title: 'Limite de consultas atingido',
        status: 429,
        code: 'uniplus.selecao.banca.limite_de_consultas_excedido',
        detail: 'Aguarde antes de consultar.',
        traceId: 't',
      },
      429,
    );
    expect(tela().textContent).toContain('Não foi possível consultar a manifestação de interesse');
    expect(tela().textContent).toContain('Aguarde antes de consultar.');

    tela().querySelector('button')?.click();
    await propagar();
    await responder(manifestacao([chamada('ABERTO')]));

    expect(link()).not.toBeNull();
  });
});
