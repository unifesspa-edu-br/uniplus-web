import { bootstrapApplication } from '@angular/platform-browser';
import { avisarFalhaNaAbertura, informarCodigoInicialExecutado } from '@uniplus/shared-core/dom';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app';
import { receberConvitesPeloEndereco } from './app/features/assinantes/referencia-do-convite';

// Antes de tudo: o login, o roteador e o console não podem ver a referência do convite.
const vaiRecarregar = receberConvitesPeloEndereco(window);
informarCodigoInicialExecutado(document);

if (!vaiRecarregar) {
  bootstrapApplication(AppComponent, appConfig).catch((erro) =>
    avisarFalhaNaAbertura(document, erro),
  );
}
