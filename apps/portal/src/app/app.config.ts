import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, Router, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { EstrategiaDeTituloDaPagina } from '@uniplus/shared-ui/titulo-da-pagina';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { appRoutes } from './app.routes';
import { loadingInterceptor } from '@uniplus/shared-core/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { provideRuntimeConfig } from '@uniplus/shared-data/config';
import { authErrorInterceptor, tokenInterceptor } from '@uniplus/shared-auth/interceptors';
import {
  IR_A_PAGINA_INICIAL_PUBLICA,
  ROTA_DA_PAGINA_INICIAL_PUBLICA,
  PROVEDOR_DE_LOGIN,
  provideAuth,
} from '@uniplus/shared-auth/bootstrap';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes, withComponentInputBinding()),
    { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
    // Ordem dos interceptors (ADR-0011 + ADR-0012): apiResultInterceptor é
    // o mais interno e envelopa toda response em `ApiResult<T>` antes de
    // chegar ao authErrorInterceptor, que lê o status do `HttpResponse`
    // envelopado para disparar login()/redirect em 401/403.
    provideHttpClient(
      withInterceptors([
        tokenInterceptor,
        loadingInterceptor,
        authErrorInterceptor,
        apiResultInterceptor,
      ]),
    ),
    // Runtime config (ADR-0021) — fetch /assets/runtime-config.json antes
    // do bootstrap das rotas + provê AUTH_CONFIG e BASE_PATHs a partir do
    // AppConfigService. Portal pode consumir endpoints públicos de selecao
    // e ingresso, então ambos os BASE_PATHs vêm da mesma apiUrl.
    provideRuntimeConfig(),
    {
      provide: IR_A_PAGINA_INICIAL_PUBLICA,
      useFactory: () => {
        const router = inject(Router);
        return () => void router.navigateByUrl(ROTA_DA_PAGINA_INICIAL_PUBLICA);
      },
    },
    provideAuth(),
    { provide: PROVEDOR_DE_LOGIN, useValue: { id: 'govbr' } },
  ],
};
