import { TestBed } from '@angular/core/testing';
import Keycloak from 'keycloak-js';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';
import type { AuthConfig } from '../models/auth-config.model';
import { AuthService } from './auth.service';
import { apagarCredenciais, espiarCriacaoDoKeycloak } from './auth.service.testing';

const CONFIG: AuthConfig = {
  issuerUrl: 'http://localhost:8080/realms/unifesspa',
  clientId: 'selecao-web',
  antecedenciaDaRenovacaoEmSegundos: 60,
  periodoMaximoDaSessaoEmSegundos: 86400,
  allowedUrls: ['http://localhost:5000/api/v1', 'http://localhost:8080/realms/unifesspa'],
};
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
  recusar: (erro: unknown) => void;
} {
  let recusar!: (erro: unknown) => void;
  const updateToken = vi.fn(
    () =>
      new Promise<boolean>((_resolve, reject) => {
        recusar = reject;
      }),
  );
  return { updateToken, recusar: (erro) => recusar(erro) };
}

function clienteNovoPreso(): {
  cliente: ClienteFalso;
  resolver: () => void;
  recusar: (erro: unknown) => void;
} {
  let resolver!: () => void;
  let recusar!: (erro: unknown) => void;
  const cliente = clienteBase({ token: 'acesso-novo' });
  cliente.init = vi.fn(
    () =>
      new Promise<boolean>((resolve, reject) => {
        resolver = () => resolve(true);
        recusar = (erro) => reject(erro);
      }),
  );
  return { cliente, resolver: () => resolver(), recusar: (erro) => recusar(erro) };
}

describe('AuthService — fim da sessão por credencial perdida', () => {
  let service: AuthService;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function iniciarCom(cliente: ClienteFalso) {
    const criacao = espiarCriacaoDoKeycloak(service);
    criacao.mockReturnValueOnce(comoKeycloak(cliente));
    await service.init(CONFIG);
    return criacao;
  }

  async function avancarPrazo(): Promise<void> {
    await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
  }

  async function comDuasTentativas() {
    const presa = renovacaoPresa();
    const antigo = clienteBase({ updateToken: presa.updateToken });
    const criacao = await iniciarCom(antigo);
    const primeira = service.refreshToken(30);
    await avancarPrazo();
    expect(await primeira).toBe('sem-resposta');
    const novo = clienteNovoPreso();
    criacao.mockReturnValueOnce(comoKeycloak(novo.cliente));
    const segunda = service.refreshToken(30);
    await Promise.resolve();
    return { presa, antigo, criacao, novo, segunda };
  }

  async function recusarAntiga(
    cenario: Awaited<ReturnType<typeof comDuasTentativas>>,
  ): Promise<void> {
    apagarCredenciais(cenario.antigo);
    cenario.presa.recusar(new Error('Server responded with an invalid status.'));
    await Promise.resolve();
    await Promise.resolve();
  }

  it('a primeira com 400 enquanto a segunda corre, e a segunda vence sem resposta, encerram a sessão', async () => {
    const cenario = await comDuasTentativas();
    await recusarAntiga(cenario);
    expect(service.sessaoEncerrada()).toBe(false);

    await avancarPrazo();

    expect(await cenario.segunda).toBe('sem-resposta');
    expect(service.sessaoEncerrada()).toBe(true);
    expect(service.authenticated()).toBe(false);
  });

  it('a segunda com erro de rede e depois a primeira com 400 encerram a sessão', async () => {
    const cenario = await comDuasTentativas();
    cenario.novo.recusar(new Error('Network request failed'));
    await Promise.resolve();
    await Promise.resolve();
    expect(service.sessaoEncerrada()).toBe(false);

    await recusarAntiga(cenario);

    expect(service.sessaoEncerrada()).toBe(true);
    expect(service.authenticated()).toBe(false);
  });

  it('a segunda vencida que renova atrasada não devolve a sessão encerrada pela metade', async () => {
    const cenario = await comDuasTentativas();
    await recusarAntiga(cenario);
    await avancarPrazo();
    expect(await cenario.segunda).toBe('sem-resposta');
    expect(service.sessaoEncerrada()).toBe(true);

    cenario.novo.cliente.refreshToken = 'credencial-2';
    cenario.novo.resolver();
    await Promise.resolve();
    await Promise.resolve();

    expect(service.sessaoEncerrada()).toBe(true);
    expect(service.authenticated()).toBe(false);
    expect(service.getToken()).toBeUndefined();
    expect(service.sessao()).toBeNull();
  });

  it('três tentativas com a última sem resposta encerram a sessão quando a credencial some', async () => {
    const presa = renovacaoPresa();
    const antigo = clienteBase({ updateToken: presa.updateToken });
    const criacao = await iniciarCom(antigo);
    void service.refreshToken(30);
    await avancarPrazo();
    const segunda = clienteNovoPreso();
    criacao.mockReturnValueOnce(comoKeycloak(segunda.cliente));
    void service.refreshToken(30);
    await Promise.resolve();
    await avancarPrazo();
    const terceira = clienteNovoPreso();
    criacao.mockReturnValueOnce(comoKeycloak(terceira.cliente));
    const ultima = service.refreshToken(30);
    await Promise.resolve();

    apagarCredenciais(antigo);
    presa.recusar(new Error('Server responded with an invalid status.'));
    await Promise.resolve();
    await Promise.resolve();
    expect(service.sessaoEncerrada()).toBe(false);

    await avancarPrazo();

    expect(await ultima).toBe('sem-resposta');
    expect(service.sessaoEncerrada()).toBe(true);
    expect(service.authenticated()).toBe(false);
  });
});
