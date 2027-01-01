import { TestBed } from '@angular/core/testing';
import Keycloak from 'keycloak-js';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';
import type { AuthConfig } from '../models/auth-config.model';
import { AUTH_CONFIG } from '../tokens/auth.tokens';
import { AuthService } from './auth.service';
import {
  apagarCredenciais,
  espiarCriacaoDoKeycloak,
  type ClienteDeLogin,
} from './auth.service.testing';
import { RenovacaoDoAcesso } from './renovacao-do-acesso.service';

const CONFIG: AuthConfig = {
  issuerUrl: 'http://localhost:8080/realms/unifesspa',
  clientId: 'selecao-web',
  antecedenciaDaRenovacaoEmSegundos: 60,
  periodoMaximoDaSessaoEmSegundos: 86400,
  allowedUrls: ['http://localhost:5000/api/v1', 'http://localhost:8080/realms/unifesspa'],
};
const CLAIMS = { sub: 'pessoa-ficticia', name: 'Pessoa Fictícia', exp: 2_000_000_000 };

interface ClienteFalso extends ClienteDeLogin {
  init: ReturnType<typeof vi.fn>;
  updateToken: ReturnType<typeof vi.fn>;
  logout: () => Promise<void>;
  timeSkew?: number;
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

async function cenarioComSegundaPresa(service: AuthService) {
  const presa = renovacaoPresa();
  const antigo = clienteBase({ updateToken: presa.updateToken });
  const criacao = espiarCriacaoDoKeycloak(service);
  criacao.mockReturnValueOnce(comoKeycloak(antigo));
  await service.init(CONFIG);
  const primeira = service.refreshToken(30);
  await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
  expect(await primeira).toBe('sem-resposta');

  const novo = clienteNovoPreso();
  criacao.mockReturnValueOnce(comoKeycloak(novo.cliente));
  const segunda = service.refreshToken(30);
  await Promise.resolve();
  apagarCredenciais(antigo);
  presa.recusar(new Error('Server responded with an invalid status.'));
  await Promise.resolve();
  await Promise.resolve();
  return { antigo, novo, segunda };
}

describe('RenovacaoDoAcesso — pedido enquanto a segunda renovação corre', () => {
  let service: AuthService;
  let renovacao: RenovacaoDoAcesso;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    TestBed.configureTestingModule({
      providers: [{ provide: AUTH_CONFIG, useValue: CONFIG }],
    });
    service = TestBed.inject(AuthService);
    renovacao = TestBed.inject(RenovacaoDoAcesso);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('espera a segunda renovação e sai com o acesso novo', async () => {
    const { novo, segunda } = await cenarioComSegundaPresa(service);
    expect(service.getToken()).toBeUndefined();
    expect(service.authenticated()).toBe(true);
    expect(service.sessaoEncerrada()).toBe(false);

    let resolvido = false;
    const pedido = renovacao.acessoParaOPedido().then((token) => {
      resolvido = true;
      return token;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(resolvido).toBe(false);

    novo.resolver();
    expect(await segunda).toBe('renovado');
    expect(await pedido).toBe('acesso-novo');
    expect(service.authenticated()).toBe(true);
    expect(service.sessaoEncerrada()).toBe(false);
  });

  it('com a segunda recusada, a sessão termina uma vez só e o pedido não fica preso', async () => {
    const { novo, segunda } = await cenarioComSegundaPresa(service);
    const encerrar = vi.spyOn(service, 'encerrarSessao');

    let resolvido = false;
    const pedido = renovacao.acessoParaOPedido().then((token) => {
      resolvido = true;
      return token;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(resolvido).toBe(false);

    apagarCredenciais(novo.cliente);
    novo.recusar(new Error('Server responded with an invalid status.'));

    expect(await segunda).toBe('nao-renovado');
    expect(await pedido).toBeUndefined();
    expect(resolvido).toBe(true);
    expect(encerrar).toHaveBeenCalledTimes(1);
    expect(service.sessaoEncerrada()).toBe(true);
    expect(service.authenticated()).toBe(false);
    expect(await renovacao.acessoParaOPedido()).toBeUndefined();
    expect(encerrar).toHaveBeenCalledTimes(1);
  });
});
