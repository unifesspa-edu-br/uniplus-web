import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ExigenciaDoCalculoCodigo,
  SELECAO_BASE_PATH,
  SituacaoDoDocumentoDoResultadoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ResultadoDaClassificacaoPage } from './resultado-da-classificacao.page';
import {
  BASE,
  DOCUMENTOS,
  DO_PROCESSO,
  FALHA_DO_SERVIDOR,
  IMPEDIMENTOS,
  SEM_DOCUMENTO,
  comDocumento,
  documento,
} from './resultado-da-classificacao.page.testing';

describe('ResultadoDaClassificacaoPage', () => {
  let fixture: ComponentFixture<ResultadoDaClassificacaoPage>;
  let controller: HttpTestingController;
  let permissoes: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    permissoes = [];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: { tem: (c: string) => permissoes.includes(c) } },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
  });

  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const texto = (): string => (tela().textContent ?? '').replace(/\s+/g, ' ');

  async function estabilizar(esperaEmMs = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(esperaEmMs);
    fixture.detectChanges();
  }

  async function responder(url: string, corpo: object, status = 200): Promise<void> {
    const headers = status >= 400 ? { 'Content-Type': 'application/problem+json' } : undefined;
    controller.expectOne(url).flush(corpo, { status, statusText: 'resposta', headers });
    await estabilizar();
  }

  async function clicar(rotulo: string): Promise<void> {
    const botao = Array.from(tela().querySelectorAll('button')).find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === rotulo,
    );
    expect(botao, `botão ${rotulo}`).toBeDefined();
    botao?.click();
    await estabilizar();
  }

  async function abrir(impedimentos: ImpedimentosDaPublicacaoDto): Promise<void> {
    fixture = TestBed.createComponent(ResultadoDaClassificacaoPage);
    fixture.componentRef.setInput('id', 'processo-1');
    fixture.componentRef.setInput('produtoId', 'produto-1');
    await estabilizar();
    await responder(`${DO_PROCESSO}/produtos-previstos`, {
      fases: [
        {
          produtos: [{ id: 'produto-1', tipoNome: 'Resultado preliminar', tipoCodigo: 'RP' }],
          etapas: [],
        },
      ],
      etapasSemFase: [],
    });
    await responder(IMPEDIMENTOS, impedimentos);
  }

  it('mostra o item, o que falta e o pedido do documento', async () => {
    await abrir(SEM_DOCUMENTO);

    expect(texto()).toContain('Resultado preliminar');
    expect(texto()).toContain('O documento do resultado não foi gerado.');
    expect(texto()).toContain('Nenhum documento foi gerado.');
    expect(texto()).toContain('Gerar documento');
  });

  it('acompanha a geração até o documento ficar pronto e avisa que a conferência é antiga', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const pedido = controller.expectOne(DOCUMENTOS);
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush(documento('EM_GERACAO', 'Em geração'), { status: 202, statusText: 'Accepted' });
    await estabilizar();
    expect(texto()).toContain('Documento: Em geração.');
    expect(texto()).not.toContain('Gerar documento');

    await estabilizar(5000);
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    expect(texto()).toContain('Anexo I – Classificação, parte 1 de 2 (2 KB)');
    expect(texto()).toContain('Esta conferência pode estar desatualizada.');
  });

  it('mostra cada causa da recusa de gerar e deixa pedir de novo', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');

    await responder(
      DOCUMENTOS,
      {
        type: 'about:blank',
        title: 'Não é possível gerar o documento',
        status: 422,
        code: 'uniplus.selecao.classificacao.calculo_defasado',
        traceId: 't',
        errors: [
          { code: 'a', message: 'O cálculo está desatualizado.' },
          { code: 'b', message: 'Há 3 inscrições sem parecer.' },
        ],
      },
      422,
    );

    expect(texto()).toContain('O cálculo está desatualizado.');
    expect(texto()).toContain('Há 3 inscrições sem parecer.');
    expect(texto()).toContain('Gerar documento');
  });

  it('mostra o título da API na recusa de uma causa só', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');

    await responder(
      DOCUMENTOS,
      {
        type: 'about:blank',
        title: 'Cálculo desatualizado',
        detail: 'Calcule de novo antes de gerar.',
        status: 422,
        code: 'uniplus.selecao.classificacao.calculo_defasado',
        traceId: 't',
      },
      422,
    );

    expect(texto()).toContain('Cálculo desatualizado');
    expect(texto()).not.toContain('Calcule de novo antes de gerar.');
  });

  it('lê o documento já pedido e oferece gerar de novo o que ficou desatualizado', async () => {
    const pronto = { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' };
    await abrir({
      ...SEM_DOCUMENTO,
      documento: { id: 'documento-1', situacao: pronto, atual: false },
    });
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    expect(texto()).toContain('Os dados mudaram depois que o documento foi gerado');
    expect(texto()).toContain('Gerar de novo');
  });

  it('não diz que falta gerar enquanto o documento pedido não foi lido', async () => {
    await abrir(comDocumento('PRONTO'));

    expect(texto()).toContain('Consultando o documento…');
    expect(texto()).not.toContain('Gerar');
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
  });

  it('esquece o documento que a nova conferência não traz mais', async () => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    await clicar('Conferir de novo');
    expect(texto()).toContain('Anexo I – Classificação');
    await responder(IMPEDIMENTOS, SEM_DOCUMENTO);

    expect(texto()).not.toContain('Anexo I – Classificação');
    expect(texto()).toContain('Nenhum documento foi gerado.');
  });

  it('não confere enquanto a geração é pedida, e deixa o foco no documento', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    expect(document.activeElement?.id).toBe('resultado-documento-titulo');

    await clicar('Conferir de novo');

    const pedido = controller.expectOne(DOCUMENTOS);
    pedido.flush(documento('DESCARTADO', 'Descartado'), { status: 202, statusText: 'Accepted' });
    await estabilizar();
    expect(texto()).toContain('Os dados mudaram durante a geração');
    expect(texto()).toContain('Gerar de novo');
  });

  it('mostra por que a geração falhou e oferece gerar de novo', async () => {
    await abrir(comDocumento('FALHOU'));

    await responder(`${DOCUMENTOS}/documento-1`, {
      ...documento('FALHOU', 'Não foi possível gerar'),
      falha: { codigo: 'TEMPO_ESGOTADO', rotulo: 'O tempo de geração se esgotou' },
    });

    expect(texto()).toContain('O tempo de geração se esgotou');
    expect(texto()).toContain('Gerar de novo');
  });

  it('para de acompanhar depois de três consultas sem resposta e deixa atualizar', async () => {
    await abrir(comDocumento('EM_GERACAO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('EM_GERACAO', 'Em geração'));

    for (const espera of [5000, 10_000, 15_000]) {
      await estabilizar(espera);
      await responder(`${DOCUMENTOS}/documento-1`, FALHA_DO_SERVIDOR, 500);
    }

    expect(texto()).toContain('A geração ainda não terminou');
    await clicar('Atualizar a situação');
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));
    expect(texto()).toContain('Documento: Pronto.');
  });

  it('descarta a resposta do item anterior', async () => {
    await abrir(comDocumento('PRONTO'));
    const atrasada = controller.expectOne(`${DOCUMENTOS}/documento-1`);

    fixture.componentRef.setInput('produtoId', 'produto-2');
    await estabilizar();
    atrasada.flush(documento('PRONTO', 'Pronto'));
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(
      `${DO_PROCESSO}/produtos-previstos/produto-2/impedimentos-da-publicacao`,
      SEM_DOCUMENTO,
    );

    expect(texto()).toContain('Nenhum documento foi gerado.');
    expect(texto()).not.toContain('Anexo I – Classificação');
  });

  it('tira da tela o que já mostrava quando conferir de novo passa a ser recusado', async () => {
    await abrir(comDocumento('PRONTO'));
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    await clicar('Conferir de novo');
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).toContain('Não é possível conferir este item');
    expect(texto()).not.toContain('Documento do resultado');
    expect(texto()).not.toContain('O que falta para publicar');
  });

  it('não deixa a resposta atrasada de um item trocar a chave do pedido de outro', async () => {
    await abrir(SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const doPrimeiro = controller.expectOne(DOCUMENTOS);
    const outro = `${DO_PROCESSO}/produtos-previstos/produto-2`;
    fixture.componentRef.setInput('produtoId', 'produto-2');
    await estabilizar();
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(`${outro}/impedimentos-da-publicacao`, SEM_DOCUMENTO);
    await clicar('Gerar documento');
    const incerto = controller.expectOne(`${outro}/documentos-do-resultado`);
    incerto.flush(FALHA_DO_SERVIDOR, {
      status: 500,
      statusText: 'erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await estabilizar();

    doPrimeiro.flush(documento('PRONTO', 'Pronto'), { status: 200, statusText: 'OK' });
    await estabilizar();
    await clicar('Gerar documento');
    const repetido = controller.expectOne(`${outro}/documentos-do-resultado`);

    const chave = (pedido: typeof incerto) => pedido.request.headers.get('Idempotency-Key');
    expect(chave(repetido)).toBe(chave(incerto));
    repetido.flush(documento('PRONTO', 'Pronto'), { status: 200, statusText: 'OK' });
    await estabilizar();
  });

  it('avisa que o resultado sem cálculo no sistema é publicado de outra forma', async () => {
    await abrir({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA,
        rotulo: 'Sem cálculo no sistema',
      },
      causas: [{ codigo: 'r', mensagem: 'A regra deste processo não tem cálculo.' }],
    });

    expect(texto()).toContain('A regra deste processo não tem cálculo.');
    expect(texto()).not.toContain('Documento do resultado');
  });

  it('não oferece nova tentativa quando a recusa não vai mudar', async () => {
    fixture = TestBed.createComponent(ResultadoDaClassificacaoPage);
    fixture.componentRef.setInput('id', 'processo-1');
    fixture.componentRef.setInput('produtoId', 'produto-1');
    await estabilizar();
    await responder(`${DO_PROCESSO}/produtos-previstos`, { fases: [], etapasSemFase: [] });
    await responder(IMPEDIMENTOS, { ...FALHA_DO_SERVIDOR, status: 404 }, 404);

    expect(texto()).toContain('Não é possível conferir este item');
    expect(texto()).not.toContain('Tentar novamente');
  });

  it('abre o arquivo pelo endereço temporário que a API entrega', async () => {
    const aba = { opener: null, location: { href: '' }, close: vi.fn() };
    const abrirJanela = vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    const pronto = { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' };
    await abrir({
      ...SEM_DOCUMENTO,
      documento: { id: 'documento-1', situacao: pronto, atual: true },
    });
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    await clicar('Abrir anexo-i.pdf (abre em nova aba)');
    await responder(`${DOCUMENTOS}/documento-1/arquivos/arquivo-1/acesso`, {
      url: 'https://arquivos.exemplo/anexo-i.pdf',
      expiraEm: '2027-01-26T09:20:00Z',
    });

    expect(aba.location.href).toBe('https://arquivos.exemplo/anexo-i.pdf');
    abrirJanela.mockRestore();
  });

  it('não oferece abrir os arquivos a quem não pode, e diz o motivo', async () => {
    const pronto = { codigo: SituacaoDoDocumentoDoResultadoCodigo.PRONTO, rotulo: 'Pronto' };
    await abrir({
      ...SEM_DOCUMENTO,
      contaPodeAbrirArquivos: false,
      documento: { id: 'documento-1', situacao: pronto, atual: true },
    });
    await responder(`${DOCUMENTOS}/documento-1`, documento('PRONTO', 'Pronto'));

    expect(texto()).toContain('Sua conta não pode abrir os arquivos');
    expect(tela().querySelector('[aria-label^="Abrir anexo-i.pdf"]')).toBeNull();
  });

  it('diz que o item já foi publicado e não oferece gerar', async () => {
    await abrir({ ...SEM_DOCUMENTO, calculoId: null, impedimentosDaPrimeiraPublicacao: null });

    expect(texto()).toContain('Este resultado já foi publicado neste ciclo');
    expect(texto()).toContain('Foi publicado sem o cálculo do sistema.');
    expect(texto()).not.toContain('Gerar documento');
  });

  it.each([
    [[], 'Quem configura o processo faz a retificação.'],
    [['selecao:processos:configurar'], 'Retificar o edital'],
  ])('na configuração incompleta, com as permissões %j, mostra «%s»', async (tem, esperado) => {
    permissoes = tem;

    await abrir({
      ...SEM_DOCUMENTO,
      exigencia: {
        codigo: ExigenciaDoCalculoCodigo.CONFIGURACAO_INCOMPLETA,
        rotulo: 'Falta configurar o edital',
      },
      causas: [{ codigo: 'c', mensagem: 'Falta declarar a ordem de ocupação.' }],
    });

    expect(texto()).toContain('Falta declarar a ordem de ocupação.');
    expect(texto()).toContain(esperado);
    expect(texto()).not.toContain('Documento do resultado');
  });

  it('deixa conferir de novo quando a leitura falha', async () => {
    fixture = TestBed.createComponent(ResultadoDaClassificacaoPage);
    fixture.componentRef.setInput('id', 'processo-1');
    fixture.componentRef.setInput('produtoId', 'produto-1');
    await estabilizar();
    const falha = {
      type: 'about:blank',
      title: 'Indisponível',
      status: 500,
      code: 'x',
      traceId: 't',
    };
    await responder(`${DO_PROCESSO}/produtos-previstos`, falha, 500);
    await responder(IMPEDIMENTOS, falha, 500);

    expect(texto()).toContain('Não foi possível conferir o que falta para publicar');
  });
});
