import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  AuthErrorBannerComponent,
  LoginErrorBannerComponent,
} from '@uniplus/shared-auth/components';
import {
  AceitesPendentes,
  AvisoDeVencimentoDaSessao,
  SessaoEncerrada,
} from '@uniplus/shared-auth/bootstrap';
import {
  AvisoDeSessaoEncerradaComponent,
  AvisoDeSessaoPertoDeVencerComponent,
} from '@uniplus/shared-ui/sessao';
import { AceiteDoTermoComponent } from '@uniplus/shared-ui/aceite-do-termo';
import { AvisoDeTelaNaoBaixadaComponent } from '@uniplus/shared-ui/aviso-de-tela-nao-baixada';
import { NotificationHostComponent } from '@uniplus/shared-ui/notifications';
import {
  EstrategiaDeTituloDaPagina,
  RegiaoDeAvisoComponent,
} from '@uniplus/shared-ui/titulo-da-pagina';

@Component({
  selector: 'cfg-root',
  standalone: true,
  imports: [
    AceiteDoTermoComponent,
    AvisoDeSessaoEncerradaComponent,
    AvisoDeSessaoPertoDeVencerComponent,
    AvisoDeTelaNaoBaixadaComponent,
    RouterOutlet,
    AuthErrorBannerComponent,
    LoginErrorBannerComponent,
    NotificationHostComponent,
    RegiaoDeAvisoComponent,
  ],
  styleUrl: './app.css',
  template: `
    <auth-error-banner />
    <auth-login-error-banner />
    <ui-notification-host />
    <ui-aviso-de-sessao-encerrada
      [aberto]="sessao.aberto()"
      (entrar)="sessao.entrarNovamente()"
      (dispensar)="sessao.dispensar()"
    />
    <ui-aviso-de-sessao-perto-de-vencer
      [aberto]="vencimento.aberto()"
      [restanteEmSegundos]="vencimento.restanteEmSegundos()"
      [podeContinuar]="vencimento.situacao() === 'podeContinuar'"
      [mensagemSemResposta]="vencimento.mensagemSemResposta()"
      (continuar)="vencimento.continuar()"
      (entrar)="vencimento.entrarDeNovo()"
      (dispensar)="vencimento.dispensar()"
    />
    <ui-aceite-do-termo
      [estado]="aceites.estado()"
      (aceitar)="aceites.aceitar()"
      (continuarSem)="aceites.continuarSemAsAcoesDoPerfil()"
      (tentarNovamente)="aceites.tentarNovamente()"
    />
    <ui-aviso-de-tela-nao-baixada
      [suspenso]="sessao.aberto() || vencimento.aberto() || aceites.estado().tipo !== 'fechada'"
    />
    <ui-regiao-de-aviso [aviso]="titulo.aviso()" />
    <router-outlet />
  `,
})
export class AppComponent {
  protected readonly titulo = inject(EstrategiaDeTituloDaPagina);
  protected readonly aceites = inject(AceitesPendentes);
  protected readonly sessao = inject(SessaoEncerrada);
  protected readonly vencimento = inject(AvisoDeVencimentoDaSessao);
}
