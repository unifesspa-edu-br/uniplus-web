import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FimDaImportacaoComponent } from './fim-da-importacao.component';
import { MudancasNaImportacao } from './mudancas-na-importacao';

const BASE = 'http://localhost:5000';
const ROTA = `${BASE}/api/selecao/processos-seletivos/processo/etapas/etapa/confirmacoes-da-importacao-das-notas`;
const ANDAMENTO = `${ROTA}/andamento-do-calculo`;

const CONFIRMADA = {
  id: 'confirmacao',
  confirmadaEm: '2027-01-19T15:00:00Z',
  vale: true,
  motivoDeNaoValer: null,
};

function situacao(parcial: Record<string, unknown> = {}) {
  return {
    contaPodeConfirmar: false,
    confirmacao: null,
    impedimentos: [],
    avisos: [],
    resumo: {
      inscricoes: 120,
      edicoes: [edicao('2025', 2, 2), edicao('2026', 1, 2)],
      inscricoesSemResultadoEmNenhumaEdicao: 4,
      conflitosDecididos: 3,
      conflitosSemDecisao: 0,
    },
    calculo: calculo('CALCULO_IMPEDIDO', 'Classificação não calculada: há pendências'),
    conferidoEm: '2027-01-19T15:00:05Z',
    ...parcial,
  };
}

function edicao(ano: string, partesRecebidas: number, partesDoUltimoEnvio: number) {
  return {
    edicao: ano,
    partesDoUltimoEnvio,
    partesRecebidas,
    consultaCompleta: partesRecebidas === partesDoUltimoEnvio,
    conflitosSemDecisao: 0,
  };
}

function calculo(codigo: string, rotulo: string) {
  return { situacao: { codigo, rotulo }, calculoId: null };
}

const CALCULANDO = situacao({
  confirmacao: CONFIRMADA,
  calculo: calculo('EM_ANDAMENTO', 'Classificação em cálculo'),
});

describe('FimDaImportacaoComponent', () => {
  let fixture: ComponentFixture<FimDaImportacaoComponent>;
  let controller: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    TestBed.configureTestingModule({
      imports: [FimDaImportacaoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
  });

  const texto = (): string =>
    (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';

  async function propagar(esperaEmMs = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(esperaEmMs);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  async function abrir(): Promise<void> {
    fixture = TestBed.createComponent(FimDaImportacaoComponent);
    fixture.componentRef.setInput('etapa', { processoSeletivoId: 'processo', etapaId: 'etapa' });
    await propagar();
  }

  async function responder(url: string, corpo: object): Promise<void> {
    controller.expectOne(url).flush(corpo);
    await propagar();
  }

  async function recusar(status: number, title: string, url = ROTA): Promise<void> {
    controller
      .expectOne(url)
      .flush(
        { type: 'about:blank', title, status, traceId: 't', code: 'uniplus.teste.recusa' },
        { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await propagar();
  }

  it('avisa que confere e depois mostra os totais, sem a confirmação ainda feita', async () => {
    await abrir();
    expect(texto()).toContain('Conferindo a importação. Isso pode levar alguns segundos.');

    await responder(ROTA, situacao());

    expect(texto()).toContain('1 de 2');
    expect(texto()).toContain('pode recorrer');
    expect(texto()).toContain('Nada impede a confirmação.');
    expect(texto()).toContain('O fim da importação ainda não foi confirmado.');
    expect(texto()).toContain('O cálculo começa depois da confirmação.');
    expect(texto()).not.toContain('há pendências');
  });

  it('mostra todos os impedimentos na ordem recebida, com as edições incompletas', async () => {
    await abrir();
    await responder(
      ROTA,
      situacao({
        avisos: null,
        impedimentos: [
          {
            codigo: 'uniplus.selecao.notas_do_enem.inscricoes_em_andamento',
            mensagem: 'As inscrições estão abertas.',
          },
          {
            codigo: 'uniplus.selecao.notas_do_enem.consulta_do_inep_incompleta',
            mensagem: 'Faltam partes do retorno.',
          },
        ],
      }),
    );

    const itens = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('li > p:first-child'),
      (item) => item.textContent?.trim(),
    );
    expect(itens).toEqual(['As inscrições estão abertas.', 'Faltam partes do retorno.']);
    expect(texto()).toContain('Edições com consulta incompleta: 2026.');
    expect(texto()).toContain('Os avisos ainda não puderam ser conferidos.');
  });

  it('não chama de incompleta a consulta que ainda não pôde ser conferida', async () => {
    await abrir();
    const resumo = situacao().resumo;
    const edicoes = resumo.edicoes.map((item) => ({ ...item, consultaCompleta: null }));
    await responder(ROTA, situacao({ resumo: { ...resumo, edicoes } }));

    const celulas = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'td[data-label="Consulta ao INEP"]',
    );
    expect(Array.from(celulas, (celula) => celula.textContent?.trim())).toEqual([
      'Ainda não conferida',
      'Ainda não conferida',
    ]);
  });

  it('mostra o motivo quando a confirmação deixou de valer', async () => {
    await abrir();
    const motivo = { codigo: 'ARQUIVO_RECEBIDO_DEPOIS', rotulo: 'Chegou arquivo depois' };
    await responder(
      ROTA,
      situacao({ confirmacao: { ...CONFIRMADA, vale: false, motivoDeNaoValer: motivo } }),
    );

    expect(texto()).toContain('não vale mais. Chegou arquivo depois. É preciso confirmar de novo.');
  });

  it('mostra o motivo da recusa de acesso, sem oferecer nova tentativa', async () => {
    await abrir();
    await recusar(403, 'Sem permissão para consultar a importação.');

    expect(texto()).toContain('Sem permissão para consultar a importação.');
    expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
  });

  it('com o cálculo em curso, pergunta só o andamento e relê tudo quando termina', async () => {
    await abrir();
    await responder(ROTA, CALCULANDO);

    await propagar(5_000);
    await responder(ANDAMENTO, { emAndamento: true, conferidoEm: '2027-01-19T15:00:10Z' });
    await propagar(10_000);
    await responder(ANDAMENTO, { emAndamento: false, conferidoEm: '2027-01-19T15:00:20Z' });
    await responder(
      ROTA,
      situacao({
        confirmacao: CONFIRMADA,
        calculo: calculo('CALCULADA', 'Classificação calculada'),
      }),
    );
    await propagar(60_000);

    expect(texto()).toContain('Classificação calculada');
  });

  it('negado o acesso no acompanhamento, mostra o motivo e não consulta mais nada', async () => {
    await abrir();
    await responder(ROTA, CALCULANDO);
    await propagar(5_000);

    await recusar(403, 'Sem permissão para consultar a importação.', ANDAMENTO);
    await propagar(60_000);

    expect(texto()).toContain('Sem permissão para consultar a importação.');
    expect(texto()).not.toContain('1 de 2');
  });

  it('ignora o andamento pedido antes de outra leitura completa', async () => {
    await abrir();
    await responder(ROTA, CALCULANDO);
    await propagar(5_000);
    const antigo = controller.expectOne(ANDAMENTO);
    TestBed.inject(MudancasNaImportacao).registrar(apiOk(null, 200, new HttpHeaders()));
    await propagar();
    await responder(ROTA, CALCULANDO);

    antigo.flush({ emAndamento: false, conferidoEm: '2027-01-19T15:00:10Z' });
    await propagar();

    controller.expectNone(ROTA);
  });

  it('ao trocar de etapa, não pergunta o andamento antes de ler a situação', async () => {
    await abrir();
    await responder(ROTA, CALCULANDO);
    await propagar(5_000);
    await responder(ANDAMENTO, { emAndamento: true, conferidoEm: '2027-01-19T15:00:10Z' });

    fixture.componentRef.setInput('etapa', { processoSeletivoId: 'processo', etapaId: 'outra' });
    await propagar();
    // A pergunta que estava agendada vence com a leitura da nova etapa ainda pendente.
    await propagar(60_000);

    controller.expectNone((pedido) => pedido.url.endsWith('/andamento-do-calculo'));
    controller.expectOne(ROTA.replace('/etapas/etapa/', '/etapas/outra/')).flush(situacao());
  });

  it('terminado o cálculo, a falha da leitura completa não é repetida sozinha', async () => {
    await abrir();
    await responder(ROTA, CALCULANDO);
    await propagar(5_000);
    await responder(ANDAMENTO, { emAndamento: false, conferidoEm: '2027-01-19T15:00:10Z' });

    await recusar(500, 'Erro no servidor.');
    await propagar(60_000);

    expect(texto()).toContain('Atualize a situação antes de confirmar.');
  });

  it('relê depois de uma mudança na importação e mantém o conteúdo se a leitura falha', async () => {
    await abrir();
    await responder(ROTA, situacao());

    TestBed.inject(MudancasNaImportacao).registrar(apiOk(null, 200, new HttpHeaders()));
    await propagar();
    expect(texto()).toContain('Atualizando…');
    await recusar(500, 'Erro no servidor.');

    expect(texto()).toContain('1 de 2');
    expect(texto()).toContain('Atualize a situação antes de confirmar.');
  });
});
