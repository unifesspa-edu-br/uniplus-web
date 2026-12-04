import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTORIZACAO_BASE_PATH } from '../tokens/auth.tokens';
import { AceitesPendentes } from './aceites-pendentes.service';
import { AtividadeDaPessoa } from './atividade-da-pessoa.service';
import { AuthService } from './auth.service';

const url = 'http://api.test/api/autorizacao/aceites-pendentes';
const pendencia = {
  tipo: { codigo: 'TERMO_DE_CONFIDENCIALIDADE', rotulo: 'Termo' },
  perfis: [{ concessaoId: 'c-1', perfilId: 'p-1', nome: 'Gestor' }],
  versao: {
    id: 'versao-1',
    numero: 1,
    texto: 'Termo',
    resumo: 'Resumo',
    ato: 'Ato',
    publicadaEm: '2026-01-01T00:00:00Z',
    vigente: true,
  },
};

describe('isolamento dos aceites', () => {
  const sessao = signal<string | null>(null);
  const notificacoes = { info: vi.fn(), success: vi.fn() };
  let http: HttpTestingController;
  let servico: AceitesPendentes;

  function configurarServicos(): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
        { provide: AuthService, useValue: { sessao } },
        { provide: AtividadeDaPessoa, useValue: { houveDesde: () => true } },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
  }

  beforeEach(() => {
    sessao.set('pessoa-a:0');
    vi.clearAllMocks();
    configurarServicos();
    http = TestBed.inject(HttpTestingController);
    servico = TestBed.inject(AceitesPendentes);
    TestBed.flushEffects();
  });
  afterEach(() => http.verify());

  async function confirmarEnvioPerdido(): Promise<string | null> {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    const primeiro = http.expectOne((req) => req.method === 'POST');
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await Promise.resolve();
    servico.continuarSemAsAcoesDoPerfil();
    servico.reabrir();
    http.expectOne(url).flush([]);
    await Promise.resolve();
    return chave;
  }

  function verificarAusenciaDeEfeitos(): void {
    expect(servico.aceitesRegistrados()).toBe(0);
    expect(notificacoes.info).not.toHaveBeenCalled();
    expect(notificacoes.success).not.toHaveBeenCalled();
    TestBed.flushEffects();
    expect(servico.estado().tipo).toBe('fechada');
  }

  it('renova a chave após confirmar envio perdido e aceitar nova concessão da mesma versão', async () => {
    const chave = await confirmarEnvioPerdido();
    servico.reabrir();
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    const segundo = http.expectOne((req) => req.method === 'POST');
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(chave);
    segundo.flush(null, { status: 201, statusText: 'Created' });
    await Promise.resolve();
  });

  it('descarta consulta da pessoa anterior antes do efeito', async () => {
    const consulta = http.expectOne(url);
    sessao.set(null);
    consulta.flush([pendencia]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('fechada');
    verificarAusenciaDeEfeitos();
  });

  it('descarta envio da pessoa anterior antes do efeito', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    const envio = http.expectOne((req) => req.method === 'POST');
    const estadoAnterior = servico.estado();
    sessao.set(null);
    envio.flush(null, { status: 201, statusText: 'Created' });
    await Promise.resolve();
    expect(servico.estado()).toEqual(estadoAnterior);
    verificarAusenciaDeEfeitos();
  });

  it('não envia aceite após troca de pessoa antes do efeito', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('apresentando');
    sessao.set('pessoa-b:0');
    servico.aceitar();
    http.expectNone((req) => req.method === 'POST');
    expect(servico.estado().tipo).toBe('fechada');
  });
});
