import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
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
    resumo: 'resumo',
    ato: 'Ato',
    publicadaEm: '2026-01-01T00:00:00Z',
    vigente: true,
  },
};

const problemaTermoAlterado = {
  type: 'about:blank',
  title: 'Alterado',
  status: 409,
  code: 'uniplus.autorizacao.termo.vigente_alterado',
  traceId: '',
};

function responderTermoAlterado(http: HttpTestingController): string | null {
  const pedido = http.expectOne((req) => req.method === 'POST');
  pedido.flush(problemaTermoAlterado, {
    status: 409,
    statusText: 'Conflito',
    headers: { 'Content-Type': 'application/problem+json' },
  });
  return pedido.request.headers.get('Idempotency-Key');
}

async function apresentarTermoAlterado(
  http: HttpTestingController,
  servico: AceitesPendentes,
): Promise<string | null> {
  http.expectOne(url).flush([pendencia]);
  await Promise.resolve();
  servico.aceitar();
  const chave = responderTermoAlterado(http);
  await Promise.resolve();
  return chave;
}

async function falharConsultaAposAlteracao(
  http: HttpTestingController,
  servico: AceitesPendentes,
): Promise<void> {
  http.expectOne(url).flush([pendencia]);
  await Promise.resolve();
  servico.aceitar();
  responderTermoAlterado(http);
  await Promise.resolve();
  http.expectOne(url).flush(null, { status: 500, statusText: 'Erro' });
  await Promise.resolve();
}

describe('AceitesPendentes', () => {
  const sessao = signal<string | null>(null);
  let http: HttpTestingController;
  let servico: AceitesPendentes;
  let houveDesde: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessao.set('pessoa:0');
    houveDesde = vi.fn(() => false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
        { provide: AuthService, useValue: { sessao } },
        { provide: AtividadeDaPessoa, useValue: { houveDesde } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    servico = TestBed.inject(AceitesPendentes);
    TestBed.flushEffects();
  });
  afterEach(() => http.verify());

  it('consulta uma vez por pessoa e ignora renovação de token', async () => {
    const pedido = http.expectOne(url);
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.aceite-pendente.v1+json',
    );
    pedido.flush([pendencia]);
    await Promise.resolve();
    const estado = servico.estado();
    expect(estado.tipo === 'apresentando' && estado.perfis).toEqual(['Gestor']);
    sessao.set('pessoa:1');
    TestBed.flushEffects();
    http.expectNone(url);
    sessao.set(null);
    TestBed.flushEffects();
    expect(servico.estado().tipo).toBe('fechada');
  });

  it('várias recusas juntas fazem um só pedido de aceite', async () => {
    http.expectOne(url).flush([]);
    await Promise.resolve();

    servico.solicitar();
    servico.solicitar();
    servico.solicitar();

    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('apresentando');
  });

  it('permite dispensar e exige nova ação para reabrir', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.continuarSemAsAcoesDoPerfil();
    servico.solicitar();
    http.expectNone(url);
    houveDesde.mockReturnValue(true);
    servico.solicitar();
    http.expectOne(url).flush([]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('fechada');
  });

  it.each(['solicitar', 'reabrir'] as const)(
    'renova o acesso ao %s após aceite em outra sessão',
    async (acao) => {
      http.expectOne(url).flush([pendencia]);
      await Promise.resolve();
      servico.continuarSemAsAcoesDoPerfil();
      houveDesde.mockReturnValue(true);
      servico[acao]();
      http.expectOne(url).flush([]);
      await Promise.resolve();
      expect(servico.aceitesRegistrados()).toBe(1);
    },
  );

  it('renova o acesso ao tentar novamente uma conferência explícita', async () => {
    http.expectOne(url).flush([]);
    await Promise.resolve();
    servico.reabrir();
    http.expectOne(url).flush(null, { status: 500, statusText: 'Erro' });
    await Promise.resolve();
    servico.tentarNovamente();
    http.expectOne(url).flush([]);
    await Promise.resolve();
    expect(servico.aceitesRegistrados()).toBe(1);
  });

  it('atualiza os perfis quando uma resposta perdida é seguida de lista vazia', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    http.expectOne((req) => req.method === 'POST').error(new ProgressEvent('error'));
    await Promise.resolve();
    servico.continuarSemAsAcoesDoPerfil();
    servico.reabrir();
    http.expectOne(url).flush([]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('fechada');
    expect(servico.aceitesRegistrados()).toBe(1);
  });

  it('não atualiza os perfis quando não houve envio', async () => {
    http.expectOne(url).flush([]);
    await Promise.resolve();
    expect(servico.aceitesRegistrados()).toBe(0);
  });

  it('reabre por pedido explícito mesmo após dispensar', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.continuarSemAsAcoesDoPerfil();
    servico.reabrir();
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('apresentando');
  });

  it('envia uma vez e registra o aceite', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    servico.aceitar();
    const pedido = http.expectOne(
      'http://api.test/api/autorizacao/termos-de-responsabilidade/versoes/versao-1/aceites',
    );
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush(
      {
        id: 'aceite-1',
        aceitoEm: '2026-01-01T00:00:00Z',
        versaoId: 'versao-1',
        numero: 1,
        resumo: 'resumo',
        concessoesCobertas: ['c-1'],
      },
      { status: 201, statusText: 'Created' },
    );
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('fechada');
    expect(servico.aceitesRegistrados()).toBe(1);
  });

  it('deixa explícita a falha de uma consulta solicitada', async () => {
    http.expectOne(url).flush(null, { status: 500, statusText: 'Erro' });
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('fechada');
    servico.solicitar();
    http.expectOne(url).flush(null, { status: 500, statusText: 'Erro' });
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('indisponivel');
    servico.tentarNovamente();
    http.expectOne(url).flush([]);
    await Promise.resolve();
  });
  it('reconsulta a versão após conflito e renova a chave', async () => {
    const chave = await apresentarTermoAlterado(http, servico);
    http
      .expectOne(url)
      .flush([{ ...pendencia, versao: { ...pendencia.versao, id: 'versao-2', numero: 2 } }]);
    await Promise.resolve();
    const estado = servico.estado();
    expect(estado.tipo === 'apresentando' && estado.versao.numero).toBe(2);
    servico.aceitar();
    const pedido = http.expectOne((req) => req.url.includes('versao-2/aceites'));
    expect(pedido.request.headers.get('Idempotency-Key')).not.toBe(chave);
    pedido.flush(null, { status: 201, statusText: 'Created' });
    await Promise.resolve();
  });
  it('avisa sobre a versão alterada após falha e nova tentativa', async () => {
    await falharConsultaAposAlteracao(http, servico);
    expect(servico.estado()).toEqual({
      tipo: 'indisponivel',
      aviso: 'Leia a versão atual antes de aceitar.',
    });
    servico.tentarNovamente();
    http.expectOne(url).flush([{ ...pendencia, versao: { ...pendencia.versao, numero: 2 } }]);
    await Promise.resolve();
    const estado = servico.estado();
    expect(estado.tipo === 'apresentando' && estado.versao.numero).toBe(2);
    expect(estado.tipo === 'apresentando' && estado.aviso).toBe(
      'Leia a versão atual antes de aceitar.',
    );
  });
  it.each([
    ['uniplus.idempotency.processing_conflict', 409, true, 'Detalhe da API'],
    ['uniplus.concorrencia.espera_esgotada', 503, false, 'Problema'],
    ['uniplus.erro', 503, true, 'Problema'],
    ['uniplus.idempotency.key_ausente', 400, false, 'Detalhe da API'],
    ['uniplus.idempotency.key_malformada', 400, false, 'Detalhe da API'],
  ])(
    'apresenta o problema %s e conserva a chave somente durante processamento',
    async (code, status, conserva, falhaEsperada) => {
      http.expectOne(url).flush([pendencia]);
      await Promise.resolve();
      servico.aceitar();
      const primeiro = http.expectOne((req) => req.method === 'POST');
      const chave = primeiro.request.headers.get('Idempotency-Key');
      primeiro.flush(
        {
          type: 'about:blank',
          title: 'Problema',
          detail: 'Detalhe da API',
          status,
          code,
          traceId: '',
        },
        { status, statusText: 'Falha', headers: { 'Content-Type': 'application/problem+json' } },
      );
      await Promise.resolve();
      const estado = servico.estado();
      expect(estado.tipo === 'apresentando' && estado.falha).toBe(falhaEsperada);
      servico.aceitar();
      const segundo = http.expectOne((req) => req.method === 'POST');
      expect(segundo.request.headers.get('Idempotency-Key') === chave).toBe(conserva);
      segundo.flush(null, { status: 201, statusText: 'Created' });
      await Promise.resolve();
    },
  );

  it('mostra a falta de resposta do servidor quando o pedido não chega', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    const pedido = http.expectOne((req) => req.method === 'POST');
    pedido.error(new ProgressEvent('error'));
    await Promise.resolve();
    const estado = servico.estado();
    expect(estado.tipo === 'apresentando' && estado.falha).toBe(MENSAGEM_SEM_RESPOSTA);
  });

  it.each([true, false])(
    'reconsulta versão não encontrada, com pendência: %s',
    async (comPendencia) => {
      http.expectOne(url).flush([pendencia]);
      await Promise.resolve();
      servico.aceitar();
      const primeiro = http.expectOne((req) => req.method === 'POST');
      const chave = primeiro.request.headers.get('Idempotency-Key');
      primeiro.flush(
        {
          type: 'about:blank',
          title: 'Não encontrada',
          status: 404,
          code: 'uniplus.autorizacao.termo.versao_nao_encontrada',
          traceId: '',
        },
        {
          status: 404,
          statusText: 'Não encontrada',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
      await Promise.resolve();
      http.expectOne(url).flush(comPendencia ? [pendencia] : []);
      await Promise.resolve();
      if (!comPendencia) return expect(servico.estado().tipo).toBe('fechada');
      servico.aceitar();
      const segundo = http.expectOne((req) => req.method === 'POST');
      expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(chave);
      segundo.flush(null, { status: 201, statusText: 'Created' });
      await Promise.resolve();
    },
  );

  it('registra resolução quando não há aceite pendente', async () => {
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    servico.aceitar();
    http
      .expectOne((req) => req.method === 'POST')
      .flush(
        {
          type: 'about:blank',
          title: 'Resolvido',
          status: 409,
          code: 'uniplus.autorizacao.termo.sem_aceite_pendente',
          traceId: '',
        },
        {
          status: 409,
          statusText: 'Conflito',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('fechada');
    expect(servico.aceitesRegistrados()).toBe(1);
  });
});

describe('solicitação antes do efeito inicial', () => {
  it('consulta uma vez e abre mesmo quando o serviço acaba de ser criado', async () => {
    const sessao = signal<string | null>('pessoa:0');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
        { provide: AuthService, useValue: { sessao } },
        { provide: AtividadeDaPessoa, useValue: { houveDesde: () => true } },
      ],
    });
    const servico = TestBed.inject(AceitesPendentes);
    const http = TestBed.inject(HttpTestingController);
    servico.solicitar();
    TestBed.flushEffects();
    http.expectOne(url).flush([pendencia]);
    await Promise.resolve();
    expect(servico.estado().tipo).toBe('apresentando');
    http.verify();
  });
});
