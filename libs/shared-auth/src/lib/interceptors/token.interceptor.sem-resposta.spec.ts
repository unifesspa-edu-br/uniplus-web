import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type Keycloak from 'keycloak-js';
import { firstValueFrom } from 'rxjs';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';
import {
  apiResultInterceptor,
  EnviosSemDesfecho,
  EnvioDoComando,
  type ApiResult,
} from '@uniplus/shared-core/http';
import type { AuthConfig } from '../models/auth-config.model';
import { AtividadeDaPessoa } from '../services/atividade-da-pessoa.service';
import { AuthService } from '../services/auth.service';
import { espiarCriacaoDoKeycloak } from '../services/auth.service.testing';
import { RenovacaoDoAcesso } from '../services/renovacao-do-acesso.service';
import { AUTH_ALLOWED_URLS, AUTH_CONFIG } from '../tokens/auth.tokens';
import { tokenInterceptor } from './token.interceptor';

const INICIO = new Date('2026-11-27T12:00:00Z').getTime();
const SEGUNDO = 1000;
const API = 'http://localhost:5000/api/v1';
const URL_CONSULTA = `${API}/editais`;
const URL_ENVIO = `${API}/editais/edt-ficticio/publicar`;
const URL_SEM_CHAVE = `${API}/inscricoes/insc-ficticia`;
const CORPO = { titulo: 'Edital fictício' };
const CONFIG: AuthConfig = {
  issuerUrl: 'http://localhost:8080/realms/unifesspa',
  clientId: 'selecao-web',
  antecedenciaDaRenovacaoEmSegundos: 60,
  periodoMaximoDaSessaoEmSegundos: 86400,
  allowedUrls: [API, 'http://localhost:8080/realms/unifesspa'],
};

interface ClienteFalso {
  init: ReturnType<typeof vi.fn>;
  updateToken: ReturnType<typeof vi.fn>;
  isTokenExpired: ReturnType<typeof vi.fn>;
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

function claimsDe(emitidoEmEmSegundos: number, validadeEmSegundos: number) {
  return {
    sub: 'pessoa-ficticia',
    name: 'Pessoa Fictícia',
    iat: emitidoEmEmSegundos,
    exp: emitidoEmEmSegundos + validadeEmSegundos,
  };
}

function clienteComValidade(validadeEmSegundos: number, emitidoHaSegundos = 0): ClienteFalso {
  const emitidoEm = Math.floor(INICIO / SEGUNDO) - emitidoHaSegundos;
  const venceEm = emitidoEm + validadeEmSegundos;
  return {
    init: vi.fn(async () => true),
    updateToken: vi.fn(() => new Promise<boolean>(() => undefined)),
    isTokenExpired: vi.fn((minima = 0) => Date.now() >= (venceEm - minima) * SEGUNDO),
    logout: vi.fn(async () => undefined),
    token: 'acesso-inicial',
    refreshToken: 'credencial-1',
    idToken: 'id-1',
    timeSkew: 0,
    tokenParsed: claimsDe(emitidoEm, validadeEmSegundos),
    refreshTokenParsed: { iat: emitidoEm, exp: emitidoEm + 7200 },
    idTokenParsed: { auth_time: emitidoEm },
    authenticated: true,
    subject: 'pessoa-ficticia',
  };
}

function renovacaoPresa(): {
  updateToken: ReturnType<typeof vi.fn>;
  responder: (valor: boolean) => void;
} {
  let responder!: (valor: boolean) => void;
  const updateToken = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        responder = resolve;
      }),
  );
  return { updateToken, responder: (valor) => responder(valor) };
}

function clienteNovoQueNaoResponde(): ClienteFalso {
  return {
    ...clienteComValidade(30),
    init: vi.fn(() => new Promise<boolean>(() => undefined)),
  };
}

function clienteNovoQueRenova(acesso: string): ClienteFalso {
  const cliente = clienteComValidade(3600);
  cliente.init = vi.fn(async () => {
    const emitidoEm = Math.floor(Date.now() / SEGUNDO);
    cliente.token = acesso;
    cliente.tokenParsed = claimsDe(emitidoEm, 3600);
    cliente.refreshTokenParsed = { iat: emitidoEm, exp: emitidoEm + 7200 };
    cliente.idTokenParsed = { auth_time: emitidoEm };
    cliente.isTokenExpired = vi.fn(() => false);
    return true;
  });
  return cliente;
}

interface Cenario {
  readonly http: HttpClient;
  readonly httpMock: HttpTestingController;
  readonly criacao: ReturnType<typeof espiarCriacaoDoKeycloak>;
  readonly service: AuthService;
  readonly envios: EnviosSemDesfecho;
  readonly atividade: { valor: boolean };
}

async function preparar(clienteInicial: ClienteFalso, houveAtividade = true): Promise<Cenario> {
  const atividade = { valor: houveAtividade };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([tokenInterceptor, apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: AUTH_ALLOWED_URLS, useValue: CONFIG.allowedUrls },
      { provide: AUTH_CONFIG, useValue: CONFIG },
      {
        provide: AtividadeDaPessoa,
        useValue: {
          houveDesde: () => atividade.valor,
          proxima: () => new Promise<void>(() => undefined),
        },
      },
    ],
  });
  const service = TestBed.inject(AuthService);
  const criacao = espiarCriacaoDoKeycloak(service);
  criacao.mockReturnValueOnce(clienteInicial as unknown as Keycloak);
  await service.init(CONFIG);
  TestBed.inject(RenovacaoDoAcesso);
  TestBed.tick();
  return {
    http: TestBed.inject(HttpClient),
    httpMock: TestBed.inject(HttpTestingController),
    criacao,
    service,
    envios: TestBed.inject(EnviosSemDesfecho),
    atividade,
  };
}

function consultar(http: HttpClient): Promise<ApiResult<unknown>> {
  return firstValueFrom(http.get<ApiResult<unknown>>(URL_CONSULTA));
}

async function avancarAteOPrazo(): Promise<void> {
  await vi.advanceTimersByTimeAsync(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
}

describe('tokenInterceptor — renovação sem resposta', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(INICIO);
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  it('consulta avisa falta de resposta, nada chega ao servidor nem após a resposta atrasada', async () => {
    const presa = renovacaoPresa();
    const cliente = clienteComValidade(300, 280);
    cliente.updateToken = presa.updateToken;
    const { http, httpMock, service } = await preparar(cliente);

    const pedido = consultar(http);
    await avancarAteOPrazo();
    const resultado = await pedido;

    expect(resultado).toMatchObject({
      ok: false,
      status: 0,
      problem: { code: 'uniplus.client.network_error' },
    });
    httpMock.expectNone(URL_CONSULTA);

    cliente.token = 'acesso-renovado';
    presa.responder(true);
    await vi.advanceTimersByTimeAsync(1);

    httpMock.expectNone(URL_CONSULTA);
    expect(service.sessaoEncerrada()).toBe(false);
  });

  it('envio sem tentativa aberta recebe pedido não enviado, e nada chega ao servidor', async () => {
    const cliente = clienteComValidade(300, 280);
    const { http, httpMock } = await preparar(cliente);
    const envio = new EnvioDoComando();
    const enviando = envio.enviar(CORPO, (contexto) =>
      http.post<ApiResult<unknown>>(URL_ENVIO, CORPO, { context: contexto }),
    );

    await avancarAteOPrazo();

    expect(await enviando).toBe(false);
    expect(envio.incerta()).toBe(false);
    expect(envio.recusa()?.problema).toMatchObject({
      code: 'uniplus.client.pedido_nao_enviado',
      status: 424,
    });
    httpMock.expectNone(URL_ENVIO);
  });

  it('repetição de envio já sem confirmação continua falta de resposta, com a mesma chave', async () => {
    const cliente = clienteComValidade(100);
    const { http, httpMock, envios, atividade } = await preparar(cliente, false);
    const envio = new EnvioDoComando();
    const enviar = () =>
      envio.enviar(CORPO, (contexto) =>
        http.post<ApiResult<unknown>>(URL_ENVIO, CORPO, { context: contexto }),
      );
    const primeira = enviar();
    await vi.advanceTimersByTimeAsync(0);
    const pedido = httpMock.expectOne(URL_ENVIO);
    const chave = pedido.request.headers.get('Idempotency-Key') ?? '';
    pedido.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });
    expect(await primeira).toBe(false);
    expect(envios.semDesfecho(chave)).toBe(true);

    await vi.advanceTimersByTimeAsync(60 * SEGUNDO);
    atividade.valor = true;
    const repeticao = enviar();
    await avancarAteOPrazo();

    expect(await repeticao).toBe(false);
    expect(envio.incerta()).toBe(true);
    expect(envio.recusa()?.problema?.code).toBe('uniplus.client.network_error');
    httpMock.expectNone(URL_ENVIO);
    expect(envios.semDesfecho(chave)).toBe(true);
  });

  it('PUT sem chave: repetição depois de envio sem resposta mantém a falta de resposta', async () => {
    const cliente = clienteComValidade(100);
    const { http, httpMock, atividade } = await preparar(cliente, false);
    const primeiro = firstValueFrom(http.put<ApiResult<unknown>>(URL_SEM_CHAVE, CORPO));
    await vi.advanceTimersByTimeAsync(0);
    httpMock
      .expectOne(URL_SEM_CHAVE)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });
    expect(await primeiro).toMatchObject({ ok: false, status: 0 });

    await vi.advanceTimersByTimeAsync(60 * SEGUNDO);
    atividade.valor = true;
    const repeticao = firstValueFrom(http.put<ApiResult<unknown>>(URL_SEM_CHAVE, CORPO));
    await avancarAteOPrazo();

    expect(await repeticao).toMatchObject({
      ok: false,
      status: 0,
      problem: { code: 'uniplus.client.network_error' },
    });
    httpMock.expectNone(URL_SEM_CHAVE);
  });

  it('PUT sem chave: após resposta definitiva, novo envio barrado recebe pedido não enviado', async () => {
    const cliente = clienteComValidade(100);
    const { http, httpMock, atividade } = await preparar(cliente, false);
    const primeiro = firstValueFrom(http.put<ApiResult<unknown>>(URL_SEM_CHAVE, CORPO));
    await vi.advanceTimersByTimeAsync(0);
    httpMock
      .expectOne(URL_SEM_CHAVE)
      .flush({ id: 'insc-ficticia' }, { status: 200, statusText: 'OK' });
    expect(await primeiro).toMatchObject({ ok: true });

    await vi.advanceTimersByTimeAsync(60 * SEGUNDO);
    atividade.valor = true;
    const segundo = firstValueFrom(http.put<ApiResult<unknown>>(URL_SEM_CHAVE, CORPO));
    await avancarAteOPrazo();

    expect(await segundo).toMatchObject({
      ok: false,
      status: 424,
      problem: { code: 'uniplus.client.pedido_nao_enviado' },
    });
    httpMock.expectNone(URL_SEM_CHAVE);
  });

  it('o segundo pedido também avisa, e a tentativa com cliente novo que responde segue ao servidor', async () => {
    const cliente = clienteComValidade(300, 280);
    const { http, httpMock, criacao } = await preparar(cliente);
    const primeira = consultar(http);
    await avancarAteOPrazo();
    expect(await primeira).toMatchObject({ ok: false, status: 0 });

    criacao.mockReturnValueOnce(clienteNovoQueNaoResponde() as unknown as Keycloak);
    const segunda = consultar(http);
    await avancarAteOPrazo();
    expect(await segunda).toMatchObject({
      ok: false,
      status: 0,
      problem: { code: 'uniplus.client.network_error' },
    });
    httpMock.expectNone(URL_CONSULTA);

    criacao.mockReturnValueOnce(clienteNovoQueRenova('acesso-novo') as unknown as Keycloak);
    const terceira = consultar(http);
    await vi.advanceTimersByTimeAsync(0);
    const pedido = httpMock.expectOne(URL_CONSULTA);
    expect(pedido.request.headers.get('Authorization')).toBe('Bearer acesso-novo');
    pedido.flush({ itens: [] });

    expect(await terceira).toMatchObject({ ok: true, data: { itens: [] } });
  });
});
