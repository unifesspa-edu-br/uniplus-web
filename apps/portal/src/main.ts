import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app';
import { receberConvitesPeloEndereco } from './app/features/assinantes/referencia-do-convite';

// Antes de tudo: o login, o roteador e o console não podem ver a referência do convite.
if (!receberConvitesPeloEndereco(window)) {
  bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
}
