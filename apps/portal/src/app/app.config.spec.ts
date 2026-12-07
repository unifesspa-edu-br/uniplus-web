import { APP_INITIALIZER, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { IR_A_PAGINA_INICIAL_PUBLICA } from '@uniplus/shared-auth/bootstrap';
import { AUTH_ALLOWED_URLS, AuthService, provideAuth } from '@uniplus/shared-auth/bootstrap';
import { provideRuntimeConfig } from '@uniplus/shared-data/config';
import { testarInicializacaoDoAplicativo } from '@uniplus/shared-testing';
import { appConfig } from './app.config';

testarInicializacaoDoAplicativo({
  configuracao: appConfig,
  servicoDeAutenticacao: AuthService,
  urlsAutorizadas: AUTH_ALLOWED_URLS,
  fornecerRuntime: provideRuntimeConfig,
  fornecerAutenticacao: provideAuth,
});

it('leva à página pública pela navegação interna', () => {
  const navigateByUrl = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      ...appConfig.providers,
      { provide: Router, useValue: { navigateByUrl } },
      provideZonelessChangeDetection(),
    ],
  });
  TestBed.overrideProvider(APP_INITIALIZER, { useValue: [] });
  TestBed.inject(IR_A_PAGINA_INICIAL_PUBLICA)();
  expect(navigateByUrl).toHaveBeenCalledWith('/processos');
});
