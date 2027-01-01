import { bootstrapApplication } from '@angular/platform-browser';
import { avisarFalhaNaAbertura, informarCodigoInicialExecutado } from '@uniplus/shared-core/dom';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app';

informarCodigoInicialExecutado(document);
bootstrapApplication(AppComponent, appConfig).catch((erro) =>
  avisarFalhaNaAbertura(document, erro),
);
