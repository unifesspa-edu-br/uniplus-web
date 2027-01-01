import { TestBed } from '@angular/core/testing';
import Keycloak from 'keycloak-js';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';
import type { AuthConfig } from '../models/auth-config.model';
import { AuthService } from './auth.service';
import { espiarCriacaoDoKeycloak } from './auth.service.testing';

const CONFIG: AuthConfig = {
  issuerUrl: 'http://localhost:8080/realms/unifesspa',
  clientId: 'selecao-web',
  antecedenciaDaRenovacaoEmSegundos: 60,
  periodoMaximoDaSessaoEmSegundos: 86400,
  allowedUrls: ['http://localhost:5000/api/v1', 'http://localhost:8080/realms/unifesspa'],
};
const URL_DO_TOKEN = `${CONFIG.issuerUrl}/protocol/openid-connect/token`;
const UMA_HORA = 3600;
const CLAIMS = { sub: 'pessoa-ficticia', name: 'Pessoa Fictícia', exp: 2_000_000_000 };

interface ClienteFalso {
  init: ReturnType<typeof vi.fn>;
  updateToken: ReturnType<typeof vi.fn>;
  logout: () => Promise<void>;
  token?: string;
  refreshToken?: string;
  idToken?: string;
  timeSkew?: number;
  tokenParsed?: unknown;
  refreshTokenParsed?: unknown;
  idTokenParsed?: unknown;
  authenticated?: boolean;
  subject?: string;
}

function clienteBase(extra: Partial<ClienteFalso> = {}): ClienteFalso {
  return {
    init: vi.fn(async () => true),
    updateToken: vi.fn(() => new Promise<boolean>(() => undefined)),
    logout: vi.fn(async () => undefined),
    token: 'acesso-inicial',
    refreshToken: 'credencial-1',
    idToken: 'id-1',
    timeSkew: 0,
    tokenParsed: CLAIMS,
    refreshTokenParsed: { exp: 2_000_000_000 },
    idTokenParsed: { auth_time: 1000 },
    authenticated: true,
    subject: 'pessoa-ficticia',
    ...extra,
  };
}

function comoKeycloak(cliente: ClienteFalso): Keycloak {
  return cliente as unknown as Keycloak;
}

function renovacaoPresa(): {
  updateToken: ReturnType<typeof vi.fn>;
  responder: (valor: boolean) => void;
  recusar: (erro: unknown) => void;
} {
  let responder!: (valor: boolean) => void;
  let recusar!: (erro: unknown) => void;
  const updateToken = vi.fn(
    () =>
      new Promise<boolean>((resolve, reject) => {
        responder = resolve;
        recusar = reject;
      }),
  );
  return { updateToken, responder: (valor) => responder(valor), recusar: (erro) => recusar(erro) };
}

describe('AuthService — renovação sem resposta do servidor de login', () => {
  let service: AuthService;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function iniciarCom(cliente: ClienteFalso) {
    const criacao = espiarCriacaoDoKeycloak(service);
    criacao.mockReturnValueOnce(comoKeycloak(cliente));
    await service.init(CONFIG);
    return criacao;
  }

  async function primeiroPrazoDeRenovacao(service: AuthService) {
    const promessa = service.refreshToken(30);
    await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
    return promessa;
  }

  it('três chamadas presas recebem sem-resposta aos vinte segundos, e a sessão continua', async () => {
    const presa = renovacaoPresa();
    const cliente = clienteBase({ updateToken: presa.updateToken });
    await iniciarCom(cliente);
    let resolvidas = 0;
    const todas = Promise.all([
      service.refreshToken(30),
      service.refreshToken(30),
      service.refreshToken(30),
    ]).finally(() => (resolvidas += 1));

    await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS - 1);
    expect(resolvidas).toBe(0);
    await vi.advanceTimersByTimeAsync(1);

    expect(await todas).toEqual(['sem-resposta', 'sem-resposta', 'sem-resposta']);
    expect(cliente.updateToken).toHaveBeenCalledTimes(1);
    expect(service.sessaoEncerrada()).toBe(false);
    expect(service._getRefreshInFlight()).toBeNull();
  });

  it('a chamada seguinte cria outro cliente, renova e troca o acesso', async () => {
    const cliente = clienteBase();
    const criacao = await iniciarCom(cliente);
    expect(await primeiroPrazoDeRenovacao(service)).toBe('sem-resposta');
    const novo = clienteBase({ token: 'acesso-novo' });
    criacao.mockReturnValueOnce(comoKeycloak(novo));

    expect(await service.refreshToken(30)).toBe('renovado');

    expect(criacao).toHaveBeenCalledTimes(2);
    expect(novo.init).toHaveBeenCalledWith({
      token: 'acesso-inicial',
      refreshToken: 'credencial-1',
      idToken: 'id-1',
      timeSkew: 0,
      checkLoginIframe: false,
    });
    expect(service.getToken()).toBe('acesso-novo');
    expect(service.sessao()).toBe('pessoa-ficticia:1');
  });

  it('a renovação antecipada presa, sem ninguém esperando, libera o pedido que chega depois', async () => {
    const cliente = clienteBase();
    const criacao = await iniciarCom(cliente);
    void service.refreshToken(-1);

    await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
    expect(service._getRefreshInFlight()).toBeNull();

    const novo = clienteBase({ token: 'acesso-novo' });
    criacao.mockReturnValueOnce(comoKeycloak(novo));
    expect(await service.refreshToken(30)).toBe('renovado');
    expect(service.getToken()).toBe('acesso-novo');
  });

  it('a resposta atrasada sem outra renovação é aproveitada, e a chamada seguinte usa o mesmo cliente', async () => {
    const presa = renovacaoPresa();
    const cliente = clienteBase({ updateToken: presa.updateToken });
    const criacao = await iniciarCom(cliente);
    expect(await primeiroPrazoDeRenovacao(service)).toBe('sem-resposta');

    cliente.token = 'acesso-renovado';
    presa.responder(true);
    await Promise.resolve();
    await Promise.resolve();

    expect(service.sessao()).toBe('pessoa-ficticia:1');
    expect(service.sessaoEncerrada()).toBe(false);
    cliente.updateToken.mockResolvedValueOnce(false);
    expect(await service.refreshToken(30)).toBe('nao-renovado');
    expect(criacao).toHaveBeenCalledTimes(1);
  });

  it.each(['sucesso', '400'] as const)(
    'ignora a resposta atrasada (%s) depois que outra renovação venceu',
    async (resposta) => {
      const presa = renovacaoPresa();
      const cliente = clienteBase({ updateToken: presa.updateToken });
      const criacao = await iniciarCom(cliente);
      expect(await primeiroPrazoDeRenovacao(service)).toBe('sem-resposta');
      criacao.mockReturnValueOnce(comoKeycloak(clienteBase({ token: 'acesso-novo' })));
      expect(await service.refreshToken(30)).toBe('renovado');

      if (resposta === '400') {
        cliente.refreshToken = undefined;
        presa.recusar(new Error('Server responded with an invalid status.'));
      } else {
        presa.responder(true);
      }
      await Promise.resolve();
      await Promise.resolve();

      expect(service.sessao()).toBe('pessoa-ficticia:1');
      expect(service.sessaoEncerrada()).toBe(false);
    },
  );

  it('cliente novo com falha de rede não substitui o atual, e a tentativa seguinte cria outro', async () => {
    const cliente = clienteBase();
    const criacao = await iniciarCom(cliente);
    expect(await primeiroPrazoDeRenovacao(service)).toBe('sem-resposta');
    const comFalha = clienteBase();
    comFalha.init = vi.fn(async () => {
      throw new Error('Network request failed');
    });
    criacao.mockReturnValueOnce(comoKeycloak(comFalha));

    expect(await service.refreshToken(30)).toBe('nao-renovado');
    expect(service.getToken()).toBe('acesso-inicial');
    expect(service.sessaoEncerrada()).toBe(false);

    criacao.mockReturnValueOnce(comoKeycloak(clienteBase({ token: 'acesso-de-outro' })));
    expect(await service.refreshToken(30)).toBe('renovado');
    expect(service.getToken()).toBe('acesso-de-outro');
  });

  it('cliente novo recusado com 400 encerra a sessão', async () => {
    const cliente = clienteBase();
    const criacao = await iniciarCom(cliente);
    expect(await primeiroPrazoDeRenovacao(service)).toBe('sem-resposta');
    const recusado = clienteBase();
    recusado.init = vi.fn(async () => {
      recusado.refreshToken = undefined;
      throw new Error('Server responded with an invalid status.');
    });
    criacao.mockReturnValueOnce(comoKeycloak(recusado));

    expect(await service.refreshToken(30)).toBe('nao-renovado');
    expect(service.sessaoEncerrada()).toBe(true);
  });

  describe('quem decide o fim da sessão é a última tentativa iniciada', () => {
    async function comClienteNovoPreso() {
      const presa = renovacaoPresa();
      const cliente = clienteBase({ updateToken: presa.updateToken });
      const criacao = await iniciarCom(cliente);
      expect(await primeiroPrazoDeRenovacao(service)).toBe('sem-resposta');
      let resolver!: () => void;
      let recusar!: (erro: unknown) => void;
      const novo = clienteBase({ token: 'acesso-novo' });
      novo.init = vi.fn(
        () =>
          new Promise<boolean>((resolve, reject) => {
            resolver = () => resolve(true);
            recusar = (erro) => reject(erro);
          }),
      );
      criacao.mockReturnValueOnce(comoKeycloak(novo));
      const nova = service.refreshToken(30);
      await Promise.resolve();
      return { presa, cliente, novo, nova, resolver: () => resolver(), recusar };
    }

    async function recusarAntiga(
      cenario: Awaited<ReturnType<typeof comClienteNovoPreso>>,
    ): Promise<void> {
      cenario.cliente.refreshToken = undefined;
      cenario.presa.recusar(new Error('Server responded with an invalid status.'));
      await Promise.resolve();
      await Promise.resolve();
    }

    it('antiga com 400 enquanto a nova renova não encerra a sessão', async () => {
      const cenario = await comClienteNovoPreso();
      await recusarAntiga(cenario);

      expect(service.sessaoEncerrada()).toBe(false);
      expect(service.authenticated()).toBe(true);
      expect(service.getToken()).toBe('acesso-inicial');

      cenario.resolver();
      expect(await cenario.nova).toBe('renovado');
      expect(service.sessaoEncerrada()).toBe(false);
      expect(service.authenticated()).toBe(true);
      expect(service.getToken()).toBe('acesso-novo');
      expect(service.sessao()).toBe('pessoa-ficticia:1');
    });

    it('antiga com 400 e nova com falha de rede encerram a sessão', async () => {
      const cenario = await comClienteNovoPreso();
      await recusarAntiga(cenario);
      expect(service.sessaoEncerrada()).toBe(false);

      cenario.recusar(new Error('Network request failed'));
      expect(await cenario.nova).toBe('nao-renovado');
      expect(service.sessaoEncerrada()).toBe(true);
      expect(service.authenticated()).toBe(false);
    });

    it('as duas com 400 encerram a sessão', async () => {
      const cenario = await comClienteNovoPreso();
      await recusarAntiga(cenario);
      cenario.novo.refreshToken = undefined;

      cenario.recusar(new Error('Server responded with an invalid status.'));
      expect(await cenario.nova).toBe('nao-renovado');
      expect(service.sessaoEncerrada()).toBe(true);
      expect(service.authenticated()).toBe(false);
    });

    it('antiga renova com a nova em curso, e a nova não substitui o acesso', async () => {
      const cenario = await comClienteNovoPreso();
      cenario.cliente.token = 'acesso-renovado';
      cenario.presa.responder(true);
      await Promise.resolve();
      await Promise.resolve();

      expect(service.sessaoEncerrada()).toBe(false);
      expect(service.authenticated()).toBe(true);
      expect(service.getToken()).toBe('acesso-renovado');
      expect(service.sessao()).toBe('pessoa-ficticia:1');

      cenario.resolver();
      expect(await cenario.nova).toBe('nao-renovado');
      expect(service.sessaoEncerrada()).toBe(false);
      expect(service.authenticated()).toBe(true);
      expect(service.getToken()).toBe('acesso-renovado');
      expect(service.sessao()).toBe('pessoa-ficticia:1');
    });

    it('tentativa vencida sem resposta não segura o fim da sessão pela antiga', async () => {
      const cenario = await comClienteNovoPreso();
      await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
      expect(await cenario.nova).toBe('sem-resposta');

      await recusarAntiga(cenario);

      expect(service.sessaoEncerrada()).toBe(true);
      expect(service.authenticated()).toBe(false);
    });
  });

  describe('Keycloak real com a rede simulada', () => {
    function jwt(claims: Record<string, unknown>): string {
      return `${btoa('{}')}.${btoa(JSON.stringify(claims))}.`;
    }

    function respostaDeToken(acesso: string, renovacao: string): Response {
      const corpo = {
        access_token: acesso,
        refresh_token: renovacao,
        id_token: jwt({ auth_time: 1000 }),
        expires_in: UMA_HORA,
      };
      return { ok: true, status: 200, json: async () => corpo } as unknown as Response;
    }

    it('a fila real do keycloak-js fica presa; o cliente novo, com fila própria, renova', async () => {
      const inicial = respostaDeToken(
        jwt({ sub: 'pessoa-ficticia', iat: 1000, exp: 1000 + UMA_HORA }),
        jwt({ exp: 2_000_000_000 }),
      );
      const respostas: Promise<Response>[] = [Promise.resolve(inicial)];
      const chamadas: string[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string | URL) => {
          chamadas.push(String(url));
          return respostas.shift() ?? new Promise<Response>(() => undefined);
        }),
      );
      const real = new Keycloak({
        url: 'http://localhost:8080',
        realm: 'unifesspa',
        clientId: 'selecao-web',
      });
      await real.init({
        token: jwt({ sub: 'pessoa-ficticia', iat: 1000, exp: 1000 + UMA_HORA }),
        refreshToken: jwt({ exp: 2_000_000_000 }),
        idToken: jwt({ auth_time: 1000 }),
        timeSkew: 0,
        checkLoginIframe: false,
      });
      Object.assign(service as unknown as Record<string, unknown>, {
        keycloak: real,
        configDeLogin: CONFIG,
      });
      const antes = { chamadas: chamadas.length };

      const primeira = service.refreshToken(-1);
      await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
      expect(await primeira).toBe('sem-resposta');
      void real.updateToken(-1);
      await Promise.resolve();
      expect(chamadas.slice(antes.chamadas)).toEqual([URL_DO_TOKEN]);

      const novoAcesso = jwt({ sub: 'pessoa-ficticia', iat: 4000, exp: 4000 + UMA_HORA });
      respostas.push(Promise.resolve(respostaDeToken(novoAcesso, jwt({ exp: 2_000_000_100 }))));
      expect(await service.refreshToken(-1)).toBe('renovado');

      expect(chamadas.slice(antes.chamadas)).toEqual([URL_DO_TOKEN, URL_DO_TOKEN]);
      expect(service.getToken()).toBe(novoAcesso);
      expect(service.sessaoEncerrada()).toBe(false);
    });
  });
});
