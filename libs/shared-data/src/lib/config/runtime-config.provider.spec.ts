import { APP_INITIALIZER, ApplicationInitStatus } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService, IR_A_PAGINA_INICIAL_PUBLICA } from '@uniplus/shared-auth/bootstrap';
import { AppConfigService } from './app-config.service';
import { provideRuntimeConfig } from './runtime-config.provider';
import { describe, expect, it, afterEach } from 'vitest';
import {
  resolveRuntimeConfigPath,
  resolveGeoBasePath,
  toAuthConfig,
} from './runtime-config.provider';
import type { AppConfig } from './app-config.model';

describe('resolveRuntimeConfigPath (Story #446/#452)', () => {
  let base: HTMLBaseElement | null = null;

  afterEach(() => {
    base?.remove();
    base = null;
  });

  it('resolve relativo a document.baseURI na raiz', () => {
    expect(resolveRuntimeConfigPath()).toBe(
      new URL('assets/runtime-config.json', document.baseURI).toString(),
    );
  });

  it('resolve sob o mount point quando servido sob subpath (<base href> não-raiz)', () => {
    base = document.createElement('base');
    base.href = 'http://localhost:3000/portal/';
    document.head.appendChild(base);

    expect(document.baseURI).toBe('http://localhost:3000/portal/');
    expect(resolveRuntimeConfigPath()).toBe(
      'http://localhost:3000/portal/assets/runtime-config.json',
    );
  });
});

describe('resolveGeoBasePath (issue #570)', () => {
  function storeCom(cfg: { apiUrl: string; geoApiUrl?: string }): AppConfigService {
    return { get: () => cfg } as AppConfigService;
  }

  it('usa geoApiUrl quando presente — geo-api é host separado (ex.: HML)', () => {
    const store = storeCom({
      apiUrl: 'https://uniplus-api-hml.unifesspa.edu.br',
      geoApiUrl: 'https://geo-api-hml.unifesspa.edu.br',
    });

    expect(resolveGeoBasePath(store)).toBe('https://geo-api-hml.unifesspa.edu.br');
  });

  it('cai no apiUrl quando geoApiUrl está ausente — gateway único (dev local)', () => {
    const store = storeCom({ apiUrl: 'http://localhost:5000' });

    expect(resolveGeoBasePath(store)).toBe('http://localhost:5000');
  });
});

describe('toAuthConfig — allowlist do geoApiUrl', () => {
  function cfgCom(overrides: Partial<AppConfig>): AppConfig {
    return {
      apiUrl: 'https://uniplus-api-hml.unifesspa.edu.br',
      oidc: {
        issuerUrl: 'https://oidc.example/auth/realms/unifesspa',
        clientId: 'uniplus-portal',
        antecedenciaDaRenovacaoEmSegundos: 60,
        periodoMaximoDaSessaoEmSegundos: 86400,
      },
      ...overrides,
    };
  }

  it('inclui geoApiUrl na allowlist quando difere do apiUrl — senão tokenInterceptor não anexa o Bearer', () => {
    const cfg = cfgCom({ geoApiUrl: 'https://geo-api-hml.unifesspa.edu.br' });

    expect(toAuthConfig(cfg).allowedUrls).toEqual([
      'https://uniplus-api-hml.unifesspa.edu.br',
      'https://oidc.example/auth/realms/unifesspa',
      'https://geo-api-hml.unifesspa.edu.br',
    ]);
  });

  it('não duplica a origin quando geoApiUrl é ausente (cai no apiUrl)', () => {
    const cfg = cfgCom({});

    expect(toAuthConfig(cfg).allowedUrls).toEqual([
      'https://uniplus-api-hml.unifesspa.edu.br',
      'https://oidc.example/auth/realms/unifesspa',
    ]);
  });

  it('não duplica a origin quando geoApiUrl é igual ao apiUrl', () => {
    const cfg = cfgCom({ geoApiUrl: 'https://uniplus-api-hml.unifesspa.edu.br' });

    expect(toAuthConfig(cfg).allowedUrls).toEqual([
      'https://uniplus-api-hml.unifesspa.edu.br',
      'https://oidc.example/auth/realms/unifesspa',
    ]);
  });
});

const CONFIG_COMPLETA: AppConfig = {
  apiUrl: 'https://api.ficticia.invalid',
  oidc: {
    issuerUrl: 'https://login.ficticio.invalid/realms/unifesspa',
    clientId: 'aplicativo-ficticio',
    antecedenciaDaRenovacaoEmSegundos: 60,
    periodoMaximoDaSessaoEmSegundos: 86400,
  },
};

describe('inicializador do runtime-config', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  function prepararInicializador() {
    const load = vi.fn();
    const init = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRuntimeConfig(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { load } },
        { provide: AuthService, useValue: { init } },
      ],
    });
    const inicializacao = TestBed.inject(ApplicationInitStatus).donePromise;
    const requisicao = TestBed.inject(HttpTestingController).expectOne(
      new URL('assets/runtime-config.json', document.baseURI).toString(),
    );
    return { inicializacao, requisicao, load, init };
  }

  it('completa a abertura com os três campos preenchidos', async () => {
    const { inicializacao, requisicao, load, init } = prepararInicializador();

    requisicao.flush(CONFIG_COMPLETA);
    await inicializacao;

    expect(load).toHaveBeenCalledWith(CONFIG_COMPLETA);
    expect(init).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['apiUrl ausente', { ...CONFIG_COMPLETA, apiUrl: undefined }, 'apiUrl'],
    ['apiUrl em branco', { ...CONFIG_COMPLETA, apiUrl: '   ' }, 'apiUrl'],
    [
      'oidc.issuerUrl ausente',
      { ...CONFIG_COMPLETA, oidc: { ...CONFIG_COMPLETA.oidc, issuerUrl: undefined } },
      'oidc.issuerUrl',
    ],
    [
      'oidc.issuerUrl em branco',
      { ...CONFIG_COMPLETA, oidc: { ...CONFIG_COMPLETA.oidc, issuerUrl: '' } },
      'oidc.issuerUrl',
    ],
    [
      'oidc.clientId ausente',
      { ...CONFIG_COMPLETA, oidc: { ...CONFIG_COMPLETA.oidc, clientId: undefined } },
      'oidc.clientId',
    ],
    [
      'oidc.clientId em branco',
      { ...CONFIG_COMPLETA, oidc: { ...CONFIG_COMPLETA.oidc, clientId: '  ' } },
      'oidc.clientId',
    ],
  ])(
    'interrompe a abertura com %s sem guardar a configuração nem iniciar o login',
    async (_nome, config, campo) => {
      const { inicializacao, requisicao, load, init } = prepararInicializador();
      const falha = expect(inicializacao).rejects.toThrow(campo);

      requisicao.flush(config);
      await falha;

      expect(load).not.toHaveBeenCalled();
      expect(init).not.toHaveBeenCalled();
    },
  );
});

describe('destino da página pública', () => {
  it.each([
    ['http://localhost:4202', 'http://localhost:4202/processos'],
    [undefined, '/portal/processos'],
  ])('resolve o endereço %s ao chamar', (portalWebUrl, esperado) => {
    const assign = vi.fn();
    const get = vi.fn(() => ({ portalWebUrl }));
    TestBed.configureTestingModule({
      providers: [
        provideRuntimeConfig(),
        { provide: AppConfigService, useValue: { get } },
        { provide: DOCUMENT, useValue: { defaultView: { location: { assign } } } },
      ],
    });
    TestBed.overrideProvider(APP_INITIALIZER, { useValue: [] });
    const ir = TestBed.inject(IR_A_PAGINA_INICIAL_PUBLICA);
    expect(get).not.toHaveBeenCalled();
    ir();
    expect(assign).toHaveBeenCalledWith(esperado);
  });
});
