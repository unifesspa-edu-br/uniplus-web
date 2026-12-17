import { TestBed } from '@angular/core/testing';
import type Keycloak from 'keycloak-js';
import { AuthService } from './auth.service';
import type { AuthConfig } from '../models/auth-config.model';
import { espiarCriacaoDoKeycloak } from './auth.service.testing';

const EMISSOR = 'http://localhost:8080/realms/unifesspa';

const config: AuthConfig = {
  issuerUrl: EMISSOR,
  clientId: 'selecao-web',
  antecedenciaDaRenovacaoEmSegundos: 60,
  periodoMaximoDaSessaoEmSegundos: 86400,
  allowedUrls: [],
};

describe('AuthService — emissor da conta', () => {
  it('guarda no perfil o emissor do acesso, para indicar outras contas do mesmo emissor', async () => {
    TestBed.configureTestingModule({});
    const service = TestBed.inject(AuthService);
    espiarCriacaoDoKeycloak(service).mockReturnValue({
      init: async () => true,
      authenticated: true,
      subject: 'conta-ficticia-0001',
      tokenParsed: { iss: EMISSOR, sub: 'conta-ficticia-0001', name: 'Pessoa de Teste' },
    } as unknown as Keycloak);

    await service.init(config);

    expect(service.userProfile()?.emissor).toBe(EMISSOR);
  });
});
