import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { apagarCredenciais, type ClienteDeLogin } from './auth.service.testing';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should not be authenticated initially', () => {
    expect(service.authenticated()).toBe(false);
  });

  it('isTokenExpired devolve true sem acesso, sem lançar como a biblioteca', () => {
    const isTokenExpired = vi.fn(() => {
      throw new Error('Not authenticated');
    });
    const cliente: ClienteDeLogin & { isTokenExpired: typeof isTokenExpired } = {
      token: 'acesso',
      tokenParsed: { exp: 2_000_000_000 },
      refreshToken: 'credencial',
      isTokenExpired,
    };
    apagarCredenciais(cliente);
    (service as unknown as { keycloak: typeof cliente }).keycloak = cliente;

    expect(() => service.isTokenExpired(0)).not.toThrow();
    expect(service.isTokenExpired(0)).toBe(true);
    expect(isTokenExpired).not.toHaveBeenCalled();
  });

  it('isTokenExpired pergunta à biblioteca quando o cliente tem acesso', () => {
    const isTokenExpired = vi.fn(() => false);
    (service as unknown as { keycloak: unknown }).keycloak = { token: 'acesso', isTokenExpired };

    expect(service.isTokenExpired(15)).toBe(false);
    expect(isTokenExpired).toHaveBeenCalledWith(15);
  });
});
