import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import {
  RouteReuseStrategy,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { EstrategiaDeTituloDaPagina } from '@uniplus/shared-ui/titulo-da-pagina';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { appRoutes } from './app.routes';
import { EditorRouteReuseStrategy } from './editor-route-reuse.strategy';
import { loadingInterceptor } from '@uniplus/shared-core/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { provideRuntimeConfig } from '@uniplus/shared-data/config';
import { authErrorInterceptor, tokenInterceptor } from '@uniplus/shared-auth/interceptors';
import { provideAuth } from '@uniplus/shared-auth/bootstrap';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes, withComponentInputBinding()),
    { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
    // Rotas que declaram a mesma `reuseKey` são a mesma tela: a instância
    // sobrevive à transição entre elas, e o estado do roteador acompanha o
    // endereço. Ver `editor-route-reuse.strategy.ts`.
    { provide: RouteReuseStrategy, useClass: EditorRouteReuseStrategy },
    // Ordem dos interceptors (ADR-0011 + ADR-0012):
    // - tokenInterceptor: anexa Bearer e renova token quando próximo do expiry.
    // - loadingInterceptor: liga/desliga o spinner global via `finalize`.
    // - authErrorInterceptor: lê o `HttpResponse` envelopado pelo apiResult e
    //   reage a 401/403 com login()/redirect.
    // - apiResultInterceptor: envelopa toda response em `ApiResult<T>` para o
    //   consumer; é o mais interno, então parseia antes de authError ler.
    provideHttpClient(
      withInterceptors([
        tokenInterceptor,
        loadingInterceptor,
        authErrorInterceptor,
        apiResultInterceptor,
      ]),
    ),
    // Runtime config (ADR-0021) — fetch /assets/runtime-config.json antes
    // do bootstrap das rotas + provê AUTH_CONFIG, SELECAO_BASE_PATH e
    // INGRESSO_BASE_PATH a partir do AppConfigService.
    provideRuntimeConfig(),
    provideAuth(),
  ],
};
