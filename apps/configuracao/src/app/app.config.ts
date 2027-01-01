import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { EstrategiaDeTituloDaPagina } from '@uniplus/shared-ui/titulo-da-pagina';
import { provideAuth } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor, tokenInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { loadingInterceptor } from '@uniplus/shared-core/interceptors';
import { provideRuntimeConfig } from '@uniplus/shared-data/config';
import { alteracoesDeAcessoInterceptor } from './acesso/alteracoes-de-acesso.interceptor';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes, withComponentInputBinding()),
    { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
    provideHttpClient(
      withInterceptors([
        tokenInterceptor,
        loadingInterceptor,
        authErrorInterceptor,
        alteracoesDeAcessoInterceptor,
        apiResultInterceptor,
      ]),
    ),
    provideRuntimeConfig(),
    provideAuth(),
  ],
};
