import { describe, expect, it } from 'vitest';

import {
  conferirEnderecosObrigatorios,
  resolveConfiguracaoWebUrl,
  resolveOidcConfig,
  resolveIngressoWebUrl,
  resolvePortalWebUrl,
  type AppConfig,
} from './app-config.model';

const BASE: AppConfig = {
  apiUrl: 'http://localhost:5000',
  oidc: {
    issuerUrl: 'http://localhost:8080/realms/unifesspa',
    clientId: 'selecao-web',
    antecedenciaDaRenovacaoEmSegundos: 60,
    periodoMaximoDaSessaoEmSegundos: 86400,
  },
};

describe('resolveConfiguracaoWebUrl', () => {
  it('usa a origem declarada pelo ambiente, sem barra final', () => {
    expect(
      resolveConfiguracaoWebUrl({ ...BASE, configuracaoWebUrl: 'http://localhost:4203/' }),
    ).toBe('http://localhost:4203');
  });

  it('cai no prefixo compartilhado quando o ambiente não declara', () => {
    expect(resolveConfiguracaoWebUrl(BASE)).toBe('/configuracao');
  });

  it('trata a origem em branco como ausente', () => {
    expect(resolveConfiguracaoWebUrl({ ...BASE, configuracaoWebUrl: '   ' })).toBe('/configuracao');
    expect(resolveConfiguracaoWebUrl({ ...BASE, configuracaoWebUrl: '' })).toBe('/configuracao');
  });

  it('trata a origem declarada só com barras como ausente', () => {
    expect(resolveConfiguracaoWebUrl({ ...BASE, configuracaoWebUrl: '/' })).toBe('/configuracao');
    expect(resolveConfiguracaoWebUrl({ ...BASE, configuracaoWebUrl: ' // ' })).toBe(
      '/configuracao',
    );
  });

  it('cai no prefixo compartilhado antes de a configuração carregar', () => {
    expect(resolveConfiguracaoWebUrl(null)).toBe('/configuracao');
  });
});

describe('resolveIngressoWebUrl', () => {
  it('usa o endereço declarado, sem barra final', () => {
    expect(resolveIngressoWebUrl({ ...BASE, ingressoWebUrl: 'http://localhost:4201/' })).toBe(
      'http://localhost:4201',
    );
  });

  it.each([undefined, '  ', '//'])('com %s, cai no prefixo compartilhado', (ingressoWebUrl) => {
    expect(resolveIngressoWebUrl({ ...BASE, ingressoWebUrl })).toBe('/ingresso');
  });
});

describe('resolvePortalWebUrl', () => {
  it('remove a barra final da origem declarada', () => {
    expect(resolvePortalWebUrl({ ...BASE, portalWebUrl: 'http://localhost:4202/' })).toBe(
      'http://localhost:4202',
    );
  });

  it('usa o prefixo compartilhado quando ausente, em branco ou só barras', () => {
    expect(resolvePortalWebUrl(BASE)).toBe('/portal');
    expect(resolvePortalWebUrl(null)).toBe('/portal');
    expect(resolvePortalWebUrl({ ...BASE, portalWebUrl: '   ' })).toBe('/portal');
    expect(resolvePortalWebUrl({ ...BASE, portalWebUrl: ' // ' })).toBe('/portal');
  });
});

describe('conferirEnderecosObrigatorios', () => {
  it('aceita a configuração com os três campos preenchidos', () => {
    expect(() => conferirEnderecosObrigatorios(BASE)).not.toThrow();
  });

  it.each([undefined, '', '   '])('recusa apiUrl %j citando o campo', (apiUrl) => {
    const config = { ...BASE, apiUrl } as unknown as AppConfig;

    expect(() => conferirEnderecosObrigatorios(config)).toThrow('"apiUrl"');
  });

  it.each([undefined, '', '   '])('recusa oidc.issuerUrl %j citando o campo', (issuerUrl) => {
    const config = { ...BASE, oidc: { ...BASE.oidc, issuerUrl } } as unknown as AppConfig;

    expect(() => conferirEnderecosObrigatorios(config)).toThrow('"oidc.issuerUrl"');
  });

  it.each([undefined, '', '   '])('recusa oidc.clientId %j citando o campo', (clientId) => {
    const config = { ...BASE, oidc: { ...BASE.oidc, clientId } } as unknown as AppConfig;

    expect(() => conferirEnderecosObrigatorios(config)).toThrow('"oidc.clientId"');
  });

  it('não repete na mensagem o valor recebido', () => {
    const config = { ...BASE, apiUrl: 987654 } as unknown as AppConfig;
    let mensagem = '';
    try {
      conferirEnderecosObrigatorios(config);
    } catch (erro) {
      mensagem = (erro as Error).message;
    }

    expect(mensagem).toContain('"apiUrl"');
    expect(mensagem).not.toContain('987654');
  });

  it('cita a falta do bloco oidc pelo erro de resolveOidcConfig', () => {
    const config = { ...BASE, oidc: undefined } as unknown as AppConfig;

    expect(() => conferirEnderecosObrigatorios(config)).toThrow('bloco "oidc"');
  });
});

describe('resolveOidcConfig', () => {
  it('devolve o bloco do provedor com a antecedência da renovação', () => {
    expect(resolveOidcConfig(BASE).antecedenciaDaRenovacaoEmSegundos).toBe(60);
  });

  it.each([undefined, 0, -5, Number.NaN, '60'])(
    'recusa a antecedência da renovação %s',
    (valor) => {
      const config = { ...BASE, oidc: { ...BASE.oidc, antecedenciaDaRenovacaoEmSegundos: valor } };

      expect(() => resolveOidcConfig(config as unknown as AppConfig)).toThrow(
        'oidc.antecedenciaDaRenovacaoEmSegundos',
      );
    },
  );

  it('devolve o período máximo da sessão informado', () => {
    expect(resolveOidcConfig(BASE).periodoMaximoDaSessaoEmSegundos).toBe(86400);
  });

  it.each([undefined, 0, -5, Number.NaN, '86400'])(
    'recusa o período máximo da sessão %s',
    (valor) => {
      const config = { ...BASE, oidc: { ...BASE.oidc, periodoMaximoDaSessaoEmSegundos: valor } };

      expect(() => resolveOidcConfig(config as unknown as AppConfig)).toThrow(
        'oidc.periodoMaximoDaSessaoEmSegundos',
      );
    },
  );
});
