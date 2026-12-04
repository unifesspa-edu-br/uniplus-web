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
import { JanelaDeAceiteComponent } from '@uniplus/shared-ui/aceite';
import { NotificationHostComponent } from '@uniplus/shared-ui/notifications';

@Component({
  selector: 'cfg-root',
  standalone: true,
  imports: [
    JanelaDeAceiteComponent,
    AvisoDeSessaoEncerradaComponent,
    AvisoDeSessaoPertoDeVencerComponent,
    RouterOutlet,
    AuthErrorBannerComponent,
    LoginErrorBannerComponent,
    NotificationHostComponent,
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
      (continuar)="vencimento.continuar()"
      (entrar)="vencimento.entrarDeNovo()"
      (dispensar)="vencimento.dispensar()"
    />
    @defer (when aceites.estado().tipo !== 'fechada') {
      <ui-janela-de-aceite
        [estado]="aceites.estado()"
        (aceitar)="aceites.aceitar()"
        (continuarSem)="aceites.continuarSemAsAcoesDoPerfil()"
        (tentarNovamente)="aceites.tentarNovamente()"
      />
    }
    <router-outlet />
  `,
})
export class AppComponent {
  protected readonly aceites = inject(AceitesPendentes);
  protected readonly sessao = inject(SessaoEncerrada);
  protected readonly vencimento = inject(AvisoDeVencimentoDaSessao);
}
