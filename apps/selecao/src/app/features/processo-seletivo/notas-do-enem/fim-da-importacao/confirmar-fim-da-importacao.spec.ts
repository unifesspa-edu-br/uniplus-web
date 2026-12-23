import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FimDaImportacaoComponent } from './fim-da-importacao.component';
import {
  BASE,
  CONFIRMADA,
  CONTA_DA_SESSAO,
  ROTA,
  conta,
  situacao,
} from './fim-da-importacao.testing';
import { MudancasNaImportacao } from './mudancas-na-importacao';

const CONFIRMAR = 'Confirmar o fim da importação';
const PODE_CONFIRMAR = situacao({ contaPodeConfirmar: true });
const CONFIRMACAO = { id: 'confirmacao', confirmadaEm: '2027-01-21T18:00:00Z' };

describe('confirmação do fim da importação', () => {
  let fixture: ComponentFixture<FimDaImportacaoComponent>;
  let controller: HttpTestingController;
  let sucesso: ReturnType<typeof vi.spyOn>;
  let proximaEtapa = 0;
  let rota = ROTA;

  beforeEach(() => {
    conta.set('conta-1');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    TestBed.configureTestingModule({
      imports: [FimDaImportacaoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        CONTA_DA_SESSAO,
      ],
    });
    controller = TestBed.inject(HttpTestingController);
    sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
  });

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const texto = (): string => host().textContent?.replace(/\s+/g, ' ') ?? '';
  const dialogo = (): HTMLDialogElement | null => host().querySelector('dialog');
  const botao = (rotulo: string, onde: ParentNode = host()): HTMLButtonElement | undefined =>
    Array.from(onde.querySelectorAll('button')).find((item) => item.textContent?.trim() === rotulo);
  const noDialogo = (rotulo: string): HTMLButtonElement | undefined =>
    botao(rotulo, dialogo() ?? host());

  async function propagar(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  async function abrir(lida: object = PODE_CONFIRMAR): Promise<void> {
    const etapaId = `etapa-${++proximaEtapa}`;
    rota = ROTA.replace('/etapas/etapa/', `/etapas/${etapaId}/`);
    fixture = TestBed.createComponent(FimDaImportacaoComponent);
    fixture.componentRef.setInput('etapa', { processoSeletivoId: 'processo', etapaId });
    await propagar();
    controller.expectOne(rota).flush(lida);
    await propagar();
  }

  async function clicar(elemento: HTMLButtonElement | undefined): Promise<void> {
    elemento?.click();
    await propagar();
  }

  async function enviar(rotulo = 'Confirmar') {
    await clicar(noDialogo(rotulo));
    return controller.expectOne((pedido) => pedido.method === 'POST');
  }

  async function recusar(pedido: TestRequest, status: number, corpo: object = {}): Promise<void> {
    pedido.flush(
      {
        type: 'about:blank',
        title: 'Recusa',
        status,
        traceId: 't',
        code: 'uniplus.teste.recusa',
        ...corpo,
      },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
  }

  const reler = async (lida: object): Promise<void> => {
    controller.expectOne((pedido) => pedido.url === rota && pedido.method === 'GET').flush(lida);
    await propagar();
  };

  it('não oferece o botão a quem só consulta nem com confirmação que vale', async () => {
    await abrir(situacao());
    expect(botao(CONFIRMAR)).toBeUndefined();

    await abrir(situacao({ contaPodeConfirmar: true, confirmacao: CONFIRMADA }));
    expect(botao(CONFIRMAR)).toBeUndefined();
  });

  it('com impedimento, o botão diz o motivo e não abre a segunda confirmação', async () => {
    await abrir(
      situacao({
        contaPodeConfirmar: true,
        impedimentos: [{ codigo: 'x', mensagem: 'As inscrições estão abertas.' }],
      }),
    );
    const acionar = botao(CONFIRMAR);

    await clicar(acionar);

    const motivo = acionar?.getAttribute('aria-describedby') ?? '';
    expect(acionar?.getAttribute('aria-disabled')).toBe('true');
    expect(host().querySelector(`#${motivo}`)?.textContent).toContain('resolva os impedimentos');
    expect(dialogo()?.open).toBe(false);
  });

  it('confirma, avisa, relê a situação e leva o foco ao título', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    expect(dialogo()?.open).toBe(true);
    expect(dialogo()?.textContent).toContain('o cálculo da classificação começa');

    const pedido = await enviar();
    pedido.flush(CONFIRMACAO, { status: 201, statusText: 'Created' });
    await propagar();
    await reler(situacao({ contaPodeConfirmar: true, confirmacao: CONFIRMADA }));

    expect(sucesso).toHaveBeenCalledWith(
      'Fim da importação confirmado',
      'O cálculo da classificação começa em seguida.',
    );
    expect(dialogo()?.open).toBe(false);
    expect(botao(CONFIRMAR)).toBeUndefined();
    expect(document.activeElement?.textContent?.trim()).toBe('Fim da importação');
  });

  it('com 200, diz que o fim da importação já estava confirmado', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));

    (await enviar()).flush(CONFIRMACAO);
    await propagar();
    await reler(situacao({ confirmacao: CONFIRMADA }));

    expect(sucesso).toHaveBeenCalledWith(
      'O fim da importação já estava confirmado',
      'O cálculo da classificação começa em seguida.',
    );
  });

  it('sem resposta, repete com a mesma chave, inclusive depois de fechar e abrir', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    const primeiro = await enviar();
    primeiro.error(new ProgressEvent('error'), { status: 0 });
    await propagar();
    await reler(PODE_CONFIRMAR);
    await clicar(noDialogo('Cancelar'));
    await clicar(botao(CONFIRMAR));

    const segundo = await enviar('Repetir envio');
    segundo.flush(CONFIRMACAO, { status: 201, statusText: 'Created' });
    await propagar();
    await reler(PODE_CONFIRMAR);

    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
  });

  it('outra conta na mesma aba não herda o pedido sem resposta nem a situação', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    const primeiro = await enviar();
    primeiro.error(new ProgressEvent('error'), { status: 0 });
    await propagar();
    await reler(PODE_CONFIRMAR);

    conta.set('conta-2');
    await propagar();
    expect(dialogo()?.open ?? false).toBe(false);
    expect(botao(CONFIRMAR)).toBeUndefined();
    await reler(PODE_CONFIRMAR);
    await clicar(botao(CONFIRMAR));

    const segundo = await enviar();
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush(CONFIRMACAO, { status: 201, statusText: 'Created' });
    await propagar();
    await reler(PODE_CONFIRMAR);
  });

  it('se a situação muda com o diálogo aberto, diz e não envia', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    TestBed.inject(MudancasNaImportacao).registrar(apiOk({}, 200, new HttpHeaders()));
    await propagar();
    await reler(
      situacao({
        contaPodeConfirmar: true,
        impedimentos: [{ codigo: 'x', mensagem: 'Há conflito sem decisão.' }],
      }),
    );

    expect(dialogo()?.textContent).toContain('A situação da importação mudou.');
    expect(noDialogo('Confirmar')?.getAttribute('aria-disabled')).toBe('true');
    await clicar(noDialogo('Confirmar'));
  });

  async function mudarAImportacao(): Promise<void> {
    TestBed.inject(MudancasNaImportacao).registrar(apiOk({}, 200, new HttpHeaders()));
    await propagar();
  }

  const falharReleitura = (): Promise<void> =>
    recusar(
      controller.expectOne((pedido) => pedido.url === rota && pedido.method === 'GET'),
      500,
    );

  async function conferirQueNaoEnvia(aviso: string): Promise<void> {
    const acionar = noDialogo('Confirmar');
    const descricao = acionar?.getAttribute('aria-describedby') ?? '';
    expect(acionar?.getAttribute('aria-disabled')).toBe('true');
    expect(host().querySelector(`#${descricao}`)?.textContent).toContain(aviso);
    await clicar(acionar);
    controller.expectNone((pedido) => pedido.method === 'POST');
  }

  it('com a releitura em andamento, o diálogo diz para esperar e não envia', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    await mudarAImportacao();

    await conferirQueNaoEnvia('quando a situação terminar de atualizar');
    await reler(PODE_CONFIRMAR);

    expect(noDialogo('Confirmar')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('com a releitura que falhou, não envia até uma releitura dar certo', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    await mudarAImportacao();
    await falharReleitura();

    await conferirQueNaoEnvia('A situação não pôde ser atualizada.');
    await mudarAImportacao();
    await reler(PODE_CONFIRMAR);

    expect(noDialogo('Confirmar')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('com o pedido sem resposta, repete mesmo com a releitura que falhou', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    const primeiro = await enviar();
    primeiro.error(new ProgressEvent('error'), { status: 0 });
    await propagar();
    await falharReleitura();

    const segundo = await enviar('Repetir envio');
    segundo.flush(CONFIRMACAO, { status: 201, statusText: 'Created' });
    await propagar();
    await reler(PODE_CONFIRMAR);

    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
  });

  it('com a chave ainda em uso, o 409 deixa repetir o mesmo pedido', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    const primeiro = await enviar();
    await recusar(primeiro, 409, { code: 'uniplus.idempotency.processing_conflict' });
    await reler(PODE_CONFIRMAR);

    const segundo = await enviar('Repetir envio');
    segundo.flush(CONFIRMACAO, { status: 201, statusText: 'Created' });
    await propagar();
    await reler(PODE_CONFIRMAR);

    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
  });

  it('na recusa de negócio, mostra todas as causas, relê e não deixa insistir', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));

    await recusar(await enviar(), 422, {
      errors: [
        { code: 'a', message: 'Faltam partes do retorno.' },
        { code: 'b', message: 'Há conflito sem decisão.' },
      ],
    });
    await reler(PODE_CONFIRMAR);

    expect(dialogo()?.textContent).toContain('Faltam partes do retorno.');
    expect(dialogo()?.textContent).toContain('Há conflito sem decisão.');
    expect(dialogo()?.textContent).toContain('confira a situação antes de confirmar de novo');
    expect(noDialogo('Confirmar')).toBeUndefined();
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
  });

  it('se a releitura perde o acesso, fecha o diálogo, foca o título e não o reabre', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));
    await recusar(await enviar(), 422);

    await recusar(
      controller.expectOne((pedido) => pedido.url === rota && pedido.method === 'GET'),
      403,
    );
    expect(dialogo()).toBeNull();
    expect(document.activeElement?.textContent?.trim()).toBe('Fim da importação');

    TestBed.inject(MudancasNaImportacao).registrar(apiOk(null, 200, new HttpHeaders()));
    await propagar();
    await reler(PODE_CONFIRMAR);
    expect(dialogo()?.open).toBe(false);
  });

  it('na recusa de acesso, mostra o texto da API sem reler', async () => {
    await abrir();
    await clicar(botao(CONFIRMAR));

    await recusar(await enviar(), 403, { detail: 'Só a presidência em exercício confirma.' });

    expect(dialogo()?.textContent).toContain('Só a presidência em exercício confirma.');
    expect(texto()).toContain('1 de 2');
  });
});
