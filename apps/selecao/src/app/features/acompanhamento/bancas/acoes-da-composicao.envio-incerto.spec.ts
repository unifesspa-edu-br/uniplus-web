import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ComposicaoDasBancasApi } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { AcoesDaComposicao } from './acoes-da-composicao';
import { LOCAL_DA_FASE } from './dialogos.testing';
import { EnviosDasBancas } from './envios-das-bancas';

const falha = apiFailure(
  { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
  503,
  new HttpHeaders(),
);
const sucesso = apiOk({}, 200, new HttpHeaders());

describe('Encerrar substituição', () => {
  const chaves: (string | null)[] = [];
  const chamada = vi.fn();
  let acoes: AcoesDaComposicao;
  beforeEach(() => {
    chaves.length = 0;
    chamada.mockReset();
    chamada.mockImplementation((_local, _id, contexto) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
      return of(falha);
    });
    TestBed.configureTestingModule({
      providers: [
        AcoesDaComposicao,
        EnviosDasBancas,
        CAPACIDADES_DO_TESTE,
        { provide: ComposicaoDasBancasApi, useValue: { anteciparFimDaSubstituicao: chamada } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    });
    acoes = TestBed.inject(AcoesDaComposicao);
    TestBed.tick();
  });
  it('repete uma resposta incerta com a mesma chave', async () => {
    await acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    await acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).toBe(chaves[0]);
  });
  it('preserva a chave quando a banca é recriada', async () => {
    await acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    const outra = TestBed.runInInjectionContext(() => new AcoesDaComposicao());
    await outra.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    expect(chaves[1]).toBe(chaves[0]);
  });
  it('renova a chave depois do sucesso', async () => {
    chamada.mockImplementationOnce((_local, _id, contexto) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
      return of(sucesso);
    });
    await acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    await acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    expect(chaves[1]).not.toBe(chaves[0]);
  });
  it('usa outra chave para outra substituição', async () => {
    await acoes.anteciparFim(LOCAL_DA_FASE, 'primeira');
    await acoes.anteciparFim(LOCAL_DA_FASE, 'segunda');
    expect(chaves[1]).not.toBe(chaves[0]);
  });
});

describe('Corpo do encerramento da substituição', () => {
  it('descarta novo encerramento enquanto o anterior está pendente em outra instância', async () => {
    const notificacoes = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        AcoesDaComposicao,
        EnviosDasBancas,
        CAPACIDADES_DO_TESTE,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    const acoes = TestBed.inject(AcoesDaComposicao);
    const http = TestBed.inject(HttpTestingController);
    const primeira = acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    const requisicao = http.expectOne((pedido) =>
      pedido.url.endsWith('/substituicao/antecipacao-do-fim'),
    );
    const outra = TestBed.runInInjectionContext(() => new AcoesDaComposicao());
    expect(await outra.anteciparFim(LOCAL_DA_FASE, 'substituicao')).toEqual({
      descartado: true,
    });
    http.expectNone((pedido) => pedido.url.endsWith('/substituicao/antecipacao-do-fim'));
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(notificacoes.error).not.toHaveBeenCalled();
    requisicao.flush({});
    expect(await primeira).toEqual({ descartado: false, recusa: null });
    expect(notificacoes.success).toHaveBeenCalledOnce();
    expect(notificacoes.success).toHaveBeenCalledWith('Substituição encerrada antes do prazo');
    expect(notificacoes.error).not.toHaveBeenCalled();
  });
  it('repete corpo vazio e a mesma chave na chamada HTTP', async () => {
    TestBed.configureTestingModule({
      providers: [
        AcoesDaComposicao,
        EnviosDasBancas,
        CAPACIDADES_DO_TESTE,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    });
    const acoes = TestBed.inject(AcoesDaComposicao);
    const http = TestBed.inject(HttpTestingController);
    const primeira = acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    const requisicao = http.expectOne((pedido) =>
      pedido.url.endsWith('/substituicao/antecipacao-do-fim'),
    );
    const chave = requisicao.request.headers.get('Idempotency-Key');
    expect(chave).toBeTruthy();
    expect(requisicao.request.body).toBeNull();
    requisicao.flush(null, { status: 503, statusText: 'Falha' });
    await primeira;
    const repeticao = acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    const repetida = http.expectOne((pedido) =>
      pedido.url.endsWith('/substituicao/antecipacao-do-fim'),
    );
    expect(repetida.request.body).toBeNull();
    expect(repetida.request.headers.get('Idempotency-Key')).toBe(chave);
    repetida.flush(null, { status: 503, statusText: 'Falha' });
    await repeticao;
    http.verify();
  });
});

describe('Descarte do encerramento', () => {
  it.each(['pessoa', 'processo'])('ignora resposta após troca de %s', async (troca) => {
    const pessoa = signal('primeira');
    const resposta = new Subject<typeof sucesso>();
    const notificacoes = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        AcoesDaComposicao,
        EnviosDasBancas,
        { provide: CapacidadesNaBancaDoProcesso, useValue: { pessoaDaSessao: pessoa } },
        {
          provide: ComposicaoDasBancasApi,
          useValue: { anteciparFimDaSubstituicao: () => resposta },
        },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    TestBed.tick();
    const acoes = TestBed.inject(AcoesDaComposicao);
    TestBed.tick();
    const envio = acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');
    if (troca === 'pessoa') {
      pessoa.set('outra');
      TestBed.tick();
    } else TestBed.inject(EnviosDasBancas).daBanca({ ...LOCAL_DA_FASE, processoId: 'outro' });
    resposta.next(sucesso);
    expect(await envio).toEqual({ descartado: true });
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(notificacoes.error).not.toHaveBeenCalled();
  });
});

describe('Título do aviso das ações da composição', () => {
  const semResposta = apiFailure(
    { type: '', title: '', status: 0, code: 'uniplus.client.network_error', traceId: '' },
    0,
    new HttpHeaders(),
  );

  it.each([
    ['sem resposta', semResposta, 'Sem resposta do servidor', 'Sem resposta do servidor'],
    [
      'com recusa da API',
      falha,
      'Não foi possível retirar a pessoa',
      'Não foi possível encerrar a substituição',
    ],
  ])('%s', async (_caso, resposta, naRetirada, noEncerramento) => {
    const notificacoes = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        AcoesDaComposicao,
        EnviosDasBancas,
        CAPACIDADES_DO_TESTE,
        {
          provide: ComposicaoDasBancasApi,
          useValue: {
            retirarIntegrante: () => of(resposta),
            anteciparFimDaSubstituicao: () => of(resposta),
          },
        },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    const acoes = TestBed.inject(AcoesDaComposicao);
    TestBed.tick();

    await acoes.retirar(LOCAL_DA_FASE, 'designacao');
    await acoes.anteciparFim(LOCAL_DA_FASE, 'substituicao');

    expect(notificacoes.error.mock.calls.map(([titulo]) => titulo)).toEqual([
      naRetirada,
      noEncerramento,
    ]);
  });
});
